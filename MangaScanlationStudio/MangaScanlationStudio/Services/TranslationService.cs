using DeepL;
using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Hubs;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.Entity;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using System.Linq;
using System.Text.RegularExpressions;

namespace MangaScanlationStudio.Services
{
    public class TranslationService : ServiceBase, ITranslationService
    {
        private readonly ILogger<TranslationService> _logger;
        private readonly Translator _translator;
        private readonly ITranslationGroupingService _translationGroupingService;
        private readonly IHubContext<PipelineHub> _hubContext;

        public TranslationService(
            ApplicationDbContext context,
            IConfiguration configuration,
            ILogger<TranslationService> logger,
            ITranslationGroupingService translationGroupingService,
            IHubContext<PipelineHub> hubContext) : base(context)
        {
            _logger = logger;
            _translationGroupingService = translationGroupingService;
            _hubContext = hubContext;

            string authKey = configuration["DeepL:ApiKey"]
                ?? throw new ArgumentNullException("DeepL API Key mancante nella configurazione.");

            _translator = new Translator(authKey);
        }

        public async Task<bool> TranslateChapterAsync(int chapterId)
        {
            var chapter = await _applicationDbContext.Chapters
                .Include(c => c.Panels)
                    .ThenInclude(p => p.TextBlocks)
                .FirstOrDefaultAsync(c => c.Id == chapterId);

            if (chapter == null)
                return false;

            await _translationGroupingService.BuildGroupsForChapterAsync(chapterId);

            var groups = await _applicationDbContext.TranslationGroups
                .Include(g => g.TextBlocks)
                .Include(g => g.Panel)
                .Where(g => g.Panel.ChapterId == chapterId)
                .OrderBy(g => g.Panel.PageNumber)
                .ThenBy(g => g.Id)
                .ToListAsync();

            if (!groups.Any())
                return true;

            int currentSeriesId = chapter.SeriesId;
            var glossaryTerms = await _applicationDbContext.GlossaryTerms
                .Where(g => g.SeriesId == currentSeriesId)
                .OrderByDescending(g => g.EnglishTerm.Length)
                .ToListAsync();

            int translatedCount = 0;
            int pendingApiFailureCount = 0;
            int reviewFailureCount = 0;

            int totalGroups = groups.Count;
            int currentGroupIndex = 0;

            foreach (var group in groups)
            {
                currentGroupIndex++;

                // Aggiornamento progress bar reale (non tornerà indietro)
                int progress = (int)Math.Round((double)currentGroupIndex / totalGroups * 100);

                await _hubContext.Clients.Group($"chapter_{chapterId}")
                    .SendAsync("ReceivePipelineUpdate", new
                    {
                        Phase = "translating",
                        Progress = progress,
                        Message = $"Traduzione in corso: {currentGroupIndex}/{totalGroups}"
                    });

                if (group.NeedsReview || ShouldForceReview(group.SourceText))
                {
                    MarkGroupForReview(group);
                    // SALVIAMO SUBITO
                    await _applicationDbContext.SaveChangesAsync();
                    continue;
                }

                try
                {
                    string textToTranslate = ApplyGlossary(group.SourceText, glossaryTerms);
                    textToTranslate = TranslationTextNormalizer.NormalizeForTranslationInput(textToTranslate);

                    if (string.IsNullOrWhiteSpace(textToTranslate))
                    {
                        pendingApiFailureCount++;
                        ClearGroupTranslations(group);
                        await _applicationDbContext.SaveChangesAsync();
                        continue;
                    }

                    // Richiesta DeepL con retry
                    string? translatedText = await TranslateWithRetryAsync(textToTranslate, group.Id);

                    if (string.IsNullOrWhiteSpace(translatedText))
                    {
                        pendingApiFailureCount++;
                        ClearGroupTranslations(group);
                        // SE FALLISCE DEEPL, METTO A TRUE LA REVIEW PERCHÈ L'UTENTE DEVE INSERIRLO A MANO
                        MarkGroupForReview(group);
                        await _applicationDbContext.SaveChangesAsync();

                        // Ritardo punitivo per far sbollire l'API di DeepL prima del prossimo gruppo
                        await Task.Delay(2000);
                        continue;
                    }

                    group.TranslatedText = TranslationTextNormalizer.NormalizeTranslatedOutput(translatedText);

                    var orderedBlocks = group.TextBlocks
                        .OrderBy(tb => tb.ReadingOrder)
                        .ThenBy(tb => tb.Y1)
                        .ThenBy(tb => tb.X1)
                        .ToList();

                    bool splitOk = AssignTranslatedTextToBlocks(group.TranslatedText, orderedBlocks);

                    if (!splitOk)
                    {
                        reviewFailureCount++;
                        MarkGroupForReview(group);
                    }
                    else if (orderedBlocks.Count > 1)
                    {
                        group.NeedsReview = true;
                    }
                    else
                    {
                        group.NeedsReview = false;
                        foreach (var block in orderedBlocks) block.NeedsReview = false;
                    }

                    translatedCount++;

                    // SALVATAGGIO INCREMENTALE (Il frontend leggerà i dati parziali se l'API si spacca)
                    await _applicationDbContext.SaveChangesAsync();

                    // Throttling proattivo per NON far arrabbiare DeepL (es: max 2 richieste al secondo)
                    await Task.Delay(500);
                }
                catch (Exception ex)
                {
                    reviewFailureCount++;
                    _logger.LogError(ex, "Errore generico sul gruppo {GroupId}", group.Id);
                    MarkGroupForReview(group);
                    await _applicationDbContext.SaveChangesAsync();
                }
            }

            _logger.LogInformation(
                "Traduzione completata per ChapterId {ChapterId}. TotGroups={TotalGroups}, Tradotti={TranslatedCount}, PendingApiFailure={PendingApiFailureCount}, ReviewFailures={ReviewFailureCount}",
                chapterId,
                groups.Count,
                translatedCount,
                pendingApiFailureCount,
                reviewFailureCount);

            await _hubContext.Clients.Group($"chapter_{chapterId}")
                .SendAsync("ReceivePipelineUpdate", new
                {
                    Phase = "done",
                    Progress = 100,
                    Message = "Traduzione e divisione dei blocchi completata!"
                });

            return true;
        }

        private async Task<string?> TranslateWithRetryAsync(string text, int groupId)
        {
            const int maxAttempts = 4; // Aumentato a 4 tentativi

            for (int attempt = 1; attempt <= maxAttempts; attempt++)
            {
                try
                {
                    var translation = await _translator.TranslateTextAsync(
                        text,
                        sourceLanguageCode: LanguageCode.English,
                        targetLanguageCode: LanguageCode.Italian,
                        new TextTranslateOptions { Formality = Formality.Less });

                    return translation.Text?.Trim();
                }
                catch (TooManyRequestsException ex) when (attempt < maxAttempts)
                {
                    // Backoff esponenziale aggressivo
                    int delayMs = attempt switch
                    {
                        1 => 3000,   // 3 secondi
                        2 => 6000,   // 6 secondi
                        _ => 15000   // 15 secondi
                    };

                    _logger.LogWarning(ex,
                        "DeepL rate limit gruppo {GroupId}, tentativo {Attempt}/{MaxAttempts}. Retry tra {DelayMs}ms",
                        groupId, attempt, maxAttempts, delayMs);

                    await Task.Delay(delayMs);
                }
                catch (TooManyRequestsException ex)
                {
                    _logger.LogError(ex,
                        "DeepL rate limit persistente gruppo {GroupId} dopo {MaxAttempts} tentativi. API BLOCCATA.",
                        groupId, maxAttempts);

                    return null;
                }
            }

            return null;
        }

        private static void ClearGroupTranslations(TranslationGroup group)
        {
            group.TranslatedText = string.Empty;
            foreach (var block in group.TextBlocks)
                block.TranslatedText = string.Empty;
        }

        private static void MarkGroupForReview(TranslationGroup group)
        {
            group.NeedsReview = true;
            group.TranslatedText = string.Empty;
            foreach (var block in group.TextBlocks)
            {
                block.NeedsReview = true;
                block.TranslatedText = string.Empty;
            }
        }

        private static string ApplyGlossary(string sourceText, List<GlossaryTerm> glossaryTerms)
        {
            if (string.IsNullOrWhiteSpace(sourceText) || glossaryTerms.Count == 0)
                return sourceText;

            string result = sourceText;

            foreach (var term in glossaryTerms
                         .Where(t => !string.IsNullOrWhiteSpace(t.EnglishTerm) &&
                                     !string.IsNullOrWhiteSpace(t.ItalianTranslation))
                         .OrderByDescending(t => t.EnglishTerm.Length))
            {
                string pattern = $@"\b{Regex.Escape(term.EnglishTerm.Trim())}\b";

                result = Regex.Replace(result, pattern, term.ItalianTranslation.Trim(),
                    RegexOptions.IgnoreCase | RegexOptions.CultureInvariant);
            }

            return result;
        }
        private static List<string> SplitTextConservatively(string text)
        {
            var matches = Regex.Matches(text, @"[^.!?…;:]+[.!?…;:]*");

            return matches
                .Select(m => m.Value.Trim())
                .Where(x => !string.IsNullOrWhiteSpace(x))
                .ToList();
        }

        private static bool AssignTranslatedTextToBlocks(string translatedGroupText, List<TextBlock> orderedBlocks)
        {
            if (!orderedBlocks.Any()) return false;

            string normalizedText = Regex.Replace(translatedGroupText.Trim(), @"\s+", " ");

            // Se è un solo blocco, mettiamo tutto dentro
            if (orderedBlocks.Count == 1)
            {
                orderedBlocks[0].TranslatedText = normalizedText;
                return !string.IsNullOrWhiteSpace(orderedBlocks[0].TranslatedText);
            }

            // --- INIZIO LOGICA SMART SPLIT MULTI-BLOCCO ---
            var sourceLengths = orderedBlocks
                .Select(tb => Math.Max(1, (tb.CleanedText ?? tb.OriginalText ?? string.Empty).Trim().Length))
                .ToList();

            int totalSourceLength = sourceLengths.Sum();
            string remainingText = normalizedText;

            for (int i = 0; i < orderedBlocks.Count; i++)
            {
                // IMPORTANTE: Flaggiamo a true la review così l'utente DEVE controllare il taglio
                orderedBlocks[i].NeedsReview = true;

                // Ultimo blocco: si prende tutto ciò che rimane
                if (i == orderedBlocks.Count - 1)
                {
                    orderedBlocks[i].TranslatedText = remainingText.Trim();
                    break;
                }

                if (string.IsNullOrWhiteSpace(remainingText))
                {
                    orderedBlocks[i].TranslatedText = string.Empty;
                    continue;
                }

                // Calcoliamo la lunghezza proporzionale
                double ratio = (double)sourceLengths[i] / totalSourceLength;
                int targetLength = (int)Math.Round(remainingText.Length * ratio);

                // Troviamo il miglior punto di taglio
                int splitIndex = FindSmartSplitIndex(remainingText, targetLength);

                orderedBlocks[i].TranslatedText = remainingText.Substring(0, splitIndex).Trim();
                remainingText = remainingText.Substring(splitIndex).Trim();

                // Aggiorniamo la lunghezza per i cicli successivi
                totalSourceLength -= sourceLengths[i];
            }

            return true; // Ritorniamo true perché il taglio è avvenuto, ma andrà revisionato.
        }

        private static int FindSmartSplitIndex(string text, int targetIndex)
        {
            // Limiti di sicurezza
            if (targetIndex <= 0) targetIndex = 1;
            if (targetIndex >= text.Length) return text.Length;

            // Creiamo una "Finestra di Ricerca" attorno all'indice target (+/- 15% del testo totale)
            int window = Math.Max(15, (int)(text.Length * 0.15));
            int minIndex = Math.Max(0, targetIndex - window);
            int maxIndex = Math.Min(text.Length - 1, targetIndex + window);

            // 1. Cerchiamo punteggiatura secondaria (, ; :)
            char[] splitChars = { ',', ';', ':' };
            int bestPunctIndex = -1;
            int closestPunctDist = int.MaxValue;

            for (int i = minIndex; i <= maxIndex; i++)
            {
                if (splitChars.Contains(text[i]))
                {
                    // Tagliamo DOPO la punteggiatura
                    int splitPos = i + 1;
                    int dist = Math.Abs(splitPos - targetIndex);
                    if (dist < closestPunctDist)
                    {
                        closestPunctDist = dist;
                        bestPunctIndex = splitPos;
                    }
                }
            }

            if (bestPunctIndex != -1) return bestPunctIndex;

            // 2. Nessuna virgola trovata nella finestra? Cerchiamo lo SPAZIO vuoto più vicino
            int bestSpaceIndex = -1;
            int closestSpaceDist = int.MaxValue;

            for (int i = minIndex; i <= maxIndex; i++)
            {
                if (text[i] == ' ')
                {
                    int dist = Math.Abs(i - targetIndex);
                    if (dist < closestSpaceDist)
                    {
                        closestSpaceDist = dist;
                        bestSpaceIndex = i; // Tagliamo SULLO spazio (lo spazio verrà rimosso col Trim())
                    }
                }
            }

            if (bestSpaceIndex != -1) return bestSpaceIndex;

            // 3. Fallback assoluto: tagliamo esattamente al target (potrebbe troncare una parola, ma è rarissimo)
            return targetIndex;
        }


        private static bool ShouldForceReview(string text)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return true;
            }

            string value = text.Trim();

            if (value.Length <= 2)
            {
                return true;
            }

            if (Regex.IsMatch(value, @"^[\p{P}\p{S}\d\s]+$"))
            {
                return true;
            }

            int letters = value.Count(char.IsLetter);
            int digits = value.Count(char.IsDigit);
            int symbols = value.Count(ch => !char.IsLetterOrDigit(ch) && !char.IsWhiteSpace(ch));

            int relevantChars = letters + digits + symbols;
            if (relevantChars == 0)
            {
                return true;
            }

            double noisyRatio = (double)(digits + symbols) / relevantChars;

            if (letters < 3 && noisyRatio > 0.45)
            {
                return true;
            }

            if (Regex.IsMatch(value, @"[~`^*_#@{}<>|\\]{2,}"))
            {
                return true;
            }

            var words = Regex.Matches(value, @"[A-Za-z]+")
                .Select(m => m.Value)
                .ToList();

            if (words.Count >= 4)
            {
                int tinyWords = words.Count(w => w.Length <= 2);
                if ((double)tinyWords / words.Count >= 0.7)
                {
                    return true;
                }
            }

            return false;
        }
    }
}