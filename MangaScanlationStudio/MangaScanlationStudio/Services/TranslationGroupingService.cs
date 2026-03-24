using MangaScanlationStudio.Hubs;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Response;
using MangaScanlationStudio.Models.Entity;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using System.Text.RegularExpressions;

namespace MangaScanlationStudio.Services
{
    public class TranslationGroupingService : ServiceBase, ITranslationGroupingService
    {
        private readonly ILogger<TranslationGroupingService> _logger;
        private readonly IHubContext<PipelineHub> _hubContext;

        public TranslationGroupingService(
            ApplicationDbContext context,
            ILogger<TranslationGroupingService> logger,
            IHubContext<PipelineHub> hubContext) : base(context)
        {
            _logger = logger;
            _hubContext = hubContext;
        }

        private static string NormalizeSourceTextForTranslation(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return string.Empty;

            string value = text.Trim();
            value = Regex.Replace(value, @"\s+", " ");
            value = value.Replace(" ,", ",").Replace(" .", ".").Replace(" ;", ";")
                         .Replace(" :", ":").Replace(" !", "!").Replace(" ?", "?");
            value = Regex.Replace(value, @"(\.\s*){2,}", "...");
            value = Regex.Replace(value, @";\s*(\.\s*)+", "...");
            value = Regex.Replace(value, @"\bi\b", "I");
            value = Regex.Replace(value, @"(?<=[.!?])\s+([a-z])", m => " " + m.Groups[1].Value.ToUpperInvariant());
            return value;
        }

        public async Task<BuildGroupsResultDto> BuildGroupsForChapterAsync(int chapterId)
        {
            var chapter = await _applicationDbContext.Chapters
                .Include(c => c.Panels.OrderBy(p => p.PageNumber))
                    .ThenInclude(p => p.TextBlocks)
                .FirstOrDefaultAsync(c => c.Id == chapterId);

            if (chapter == null) throw new Exception("Capitolo non trovato.");

            // 1. PULIZIA SICURA DB (Svincola i blocchi prima di eliminare i gruppi)
            var allBlocks = chapter.Panels.SelectMany(p => p.TextBlocks).ToList();
            foreach (var block in allBlocks)
            {
                block.TranslationGroupId = null;
                block.ReadingOrder = 0;
                block.NeedsReview = false;
                block.TranslatedText = string.Empty;
            }
            await _applicationDbContext.SaveChangesAsync(); // Svincolo completo

            var existingGroups = await _applicationDbContext.TranslationGroups
                .Where(g => g.Panel.ChapterId == chapterId)
                .ToListAsync();

            if (existingGroups.Any())
            {
                _applicationDbContext.TranslationGroups.RemoveRange(existingGroups);
                await _applicationDbContext.SaveChangesAsync(); // Eliminazione pulita
            }

            var createdGroups = new List<TranslationGroup>();
            int blocksAssigned = 0, skippedBlocks = 0, blocksMarkedForReview = 0;

            var panels = chapter.Panels.OrderBy(p => p.PageNumber).ToList();
            int totalPanels = panels.Count;
            int currentPanelIndex = 0;

            foreach (var panel in panels)
            {
                currentPanelIndex++;

                // UX FLUIDA: 1 Solo aggiornamento per Pannello, percentuale reale
                int progress = (int)Math.Round((double)currentPanelIndex / totalPanels * 100);
                await _hubContext.Clients.Group($"chapter_{chapterId}")
                    .SendAsync("ReceivePipelineUpdate", new
                    {
                        Phase = "grouping",
                        Progress = progress,
                        Message = $"Creazione gruppi pannello {currentPanelIndex}/{totalPanels} in corso..."
                    });

                var orderedBlocks = panel.TextBlocks.OrderBy(tb => tb.Y1).ThenBy(tb => tb.X1).ToList();
                int readingOrder = 0;
                foreach (var block in orderedBlocks) block.ReadingOrder = readingOrder++;

                var candidateBlocks = new List<TextBlock>();
                foreach (var block in orderedBlocks)
                {
                    string candidateText = GetBestSourceText(block);

                    if (string.IsNullOrWhiteSpace(candidateText) || ShouldSkipBlock(block, candidateText))
                    {
                        skippedBlocks++;
                        continue;
                    }

                    if (ShouldMarkForReview(block, candidateText))
                    {
                        block.NeedsReview = true;
                        blocksMarkedForReview++;
                    }

                    candidateBlocks.Add(block);
                }

                var grouped = BuildGroupsForPanel(panel, candidateBlocks);

                foreach (var groupBlocks in grouped)
                {
                    if (!groupBlocks.Any()) continue;

                    var sourceText = NormalizeSourceTextForTranslation(BuildSourceText(groupBlocks));
                    if (string.IsNullOrWhiteSpace(sourceText)) { skippedBlocks += groupBlocks.Count; continue; }

                    bool groupNeedsReview = groupBlocks.Any(b => b.NeedsReview);

                    var group = new TranslationGroup
                    {
                        PanelId = panel.Id,
                        SourceText = sourceText,
                        TranslatedText = string.Empty,
                        SplitStrategy = "auto-layout",
                        NeedsReview = groupNeedsReview
                    };

                    createdGroups.Add(group);
                    await _applicationDbContext.TranslationGroups.AddAsync(group);

                    // Salviamo il gruppo per ottenere l'ID
                    await _applicationDbContext.SaveChangesAsync();

                    foreach (var block in groupBlocks.OrderBy(b => b.ReadingOrder))
                    {
                        block.TranslationGroupId = group.Id;
                        blocksAssigned++;
                    }
                }
            }

            // SALVATAGGIO FINALE ASSOLUTO prima di ritornare (evita il bug della pagina vuota)
            await _applicationDbContext.SaveChangesAsync();

            _logger.LogInformation(
                "Grouping completato per ChapterId {ChapterId}. GroupsCreated={GroupsCreated}, BlocksAssigned={BlocksAssigned}, SkippedBlocks={SkippedBlocks}, BlocksMarkedForReview={BlocksMarkedForReview}",
                chapterId, createdGroups.Count, blocksAssigned, skippedBlocks, blocksMarkedForReview);

            await _hubContext.Clients.Group($"chapter_{chapterId}")
                .SendAsync("ReceivePipelineUpdate", new
                {
                    Phase = "done",
                    Progress = 100,
                    Message = "Creazione dei gruppi completata con successo!"
                });

            return new BuildGroupsResultDto
            {
                ChapterId = chapterId,
                GroupsCreated = createdGroups.Count,
                BlocksAssigned = blocksAssigned,
                SkippedBlocks = skippedBlocks,
                BlocksMarkedForReview = blocksMarkedForReview
            };
        }

        public async Task<object> GetGroupsForChapterAsync(int chapterId)
        {
            var groups = await _applicationDbContext.TranslationGroups
                .AsNoTracking()
                .Include(g => g.Panel)
                .Include(g => g.TextBlocks)
                .Where(g => g.Panel.ChapterId == chapterId)
                .OrderBy(g => g.Panel.PageNumber)
                .ThenBy(g => g.Id)
                .Select(g => new
                {
                    Id = g.Id,
                    PanelId = g.PanelId,
                    PageNumber = g.Panel.PageNumber,
                    SourceText = g.SourceText,
                    TranslatedText = g.TranslatedText,
                    SplitStrategy = g.SplitStrategy,
                    NeedsReview = g.NeedsReview,
                    Blocks = g.TextBlocks
                        .OrderBy(tb => tb.ReadingOrder)
                        .ThenBy(tb => tb.Y1)
                        .ThenBy(tb => tb.X1)
                        .Select(tb => new
                        {
                            Id = tb.Id,
                            PanelId = tb.PanelId,
                            ReadingOrder = tb.ReadingOrder,
                            OriginalText = tb.OriginalText,
                            CleanedText = tb.CleanedText,
                            TranslatedText = tb.TranslatedText,
                            TextType = tb.TextType,
                            NeedsReview = tb.NeedsReview,
                            X1 = tb.X1,
                            Y1 = tb.Y1,
                            X2 = tb.X2,
                            Y2 = tb.Y2
                        }).ToList()
                }).ToListAsync();

            return groups;
        }

        public async Task<TranslationGroupResponseDto?> PatchGroupAsync(TranslationGroupPatchDto dto)
        {
            var group = await _applicationDbContext.TranslationGroups
                .Include(g => g.TextBlocks)
                .FirstOrDefaultAsync(g => g.Id == dto.Id);

            if (group == null) return null;

            if (dto.SourceText != null) group.SourceText = dto.SourceText.Trim();
            if (dto.NeedsReview.HasValue) group.NeedsReview = dto.NeedsReview.Value;

            if (dto.Blocks != null)
            {
                foreach (var blockDto in dto.Blocks)
                {
                    var block = group.TextBlocks.FirstOrDefault(tb => tb.Id == blockDto.Id);
                    if (block == null) continue;

                    if (blockDto.TranslatedText != null) block.TranslatedText = blockDto.TranslatedText.Trim();
                    if (blockDto.ReadingOrder.HasValue) block.ReadingOrder = blockDto.ReadingOrder.Value;
                    if (blockDto.NeedsReview.HasValue) block.NeedsReview = blockDto.NeedsReview.Value;

                    // FIX 1: Permettiamo di salvare la stringa vuota se l'utente vuole svuotare il blocco
                    if (blockDto.CleanedText != null) block.CleanedText = blockDto.CleanedText.Trim();

                    // FIX 2 (TYPESETTER BUG): Salviamo finalmente il TextType ("narration", "thought", ecc.)
                    // Assicurati che nel TranslationGroupPatchDto.TextBlockPatchDto ci sia la property "TextType"
                    if (!string.IsNullOrWhiteSpace(blockDto.TextType)) block.TextType = blockDto.TextType.Trim().ToLowerInvariant();
                }
            }

            await _applicationDbContext.SaveChangesAsync();

            // Mappiamo su DTO sicuro
            return new TranslationGroupResponseDto
            {
                Id = group.Id,
                PanelId = group.PanelId,
                SourceText = group.SourceText,
                TranslatedText = group.TranslatedText,
                SplitStrategy = group.SplitStrategy,
                NeedsReview = group.NeedsReview,
                Blocks = group.TextBlocks
                    .OrderBy(tb => tb.ReadingOrder)
                    .Select(tb => new TextBlockResponseDto
                    {
                        Id = tb.Id,
                        PanelId = tb.PanelId,
                        ReadingOrder = tb.ReadingOrder,
                        OriginalText = tb.OriginalText,
                        CleanedText = tb.CleanedText,
                        TranslatedText = tb.TranslatedText,
                        TextType = tb.TextType, // Ora tornerà quello corretto!
                        NeedsReview = tb.NeedsReview
                    }).ToList()
            };
        }


        public async Task<bool> MergeGroupDownAsync(int groupId)
        {
            var groupA = await _applicationDbContext.TranslationGroups.FindAsync(groupId);
            if (groupA == null) return false;

            // Determina la posizione reale di groupA nel panel tramite il minimo readingOrder
            // dei suoi blocchi. Cercare il "gruppo successivo" per Id > X era sbagliato perché
            // DetachBlockToNewGroupAsync crea nuovi gruppi con Id autoincrement alto ma
            // readingOrder basso: il vecchio metodo non trovava mai un successore valido.
            var minReadingOrderA = await _applicationDbContext.TextBlocks
                .Where(b => b.TranslationGroupId == groupId)
                .Select(b => (int?)b.ReadingOrder)
                .MinAsync();

            if (minReadingOrderA == null) return false; // groupA è vuoto, merge impossibile

            // Trova il gruppo visualmente successivo: quello il cui blocco con readingOrder
            // minimo viene subito dopo il minimo di groupA nello stesso panel.
            // Il ThenBy(Id) rende il risultato deterministico in caso di parità di readingOrder.
            var groupB = await _applicationDbContext.TranslationGroups
                .Where(g => g.PanelId == groupA.PanelId && g.Id != groupA.Id)
                .Select(g => new
                {
                    Group = g,
                    MinReadingOrder = g.TextBlocks.Min(b => (int?)b.ReadingOrder)
                })
                .Where(x => x.MinReadingOrder > minReadingOrderA)
                .OrderBy(x => x.MinReadingOrder)
                .ThenBy(x => x.Group.Id)
                .Select(x => x.Group)
                .FirstOrDefaultAsync();

            if (groupB == null) return false;

            var blocksToMove = await _applicationDbContext.TextBlocks.Where(b => b.TranslationGroupId == groupB.Id).ToListAsync();
            foreach (var block in blocksToMove)
            {
                block.TranslationGroupId = groupA.Id;
            }
            await _applicationDbContext.SaveChangesAsync();

            _applicationDbContext.TranslationGroups.Remove(groupB);
            await _applicationDbContext.SaveChangesAsync();

            var allBlocksA = await _applicationDbContext.TextBlocks
                .Where(b => b.TranslationGroupId == groupA.Id)
                .OrderBy(b => b.ReadingOrder)
                .ToListAsync();

            groupA.SourceText = NormalizeSourceTextForTranslation(BuildSourceText(allBlocksA));
            groupA.TranslatedText = string.Empty;
            groupA.NeedsReview = true;

            await _applicationDbContext.SaveChangesAsync();
            return true;
        }

        public async Task<bool> DetachBlockToNewGroupAsync(int blockId)
        {
            var block = await _applicationDbContext.TextBlocks.FirstOrDefaultAsync(b => b.Id == blockId);
            if (block == null || block.TranslationGroupId == null) return false;

            int oldGroupId = block.TranslationGroupId.Value;

            int blocksInGroup = await _applicationDbContext.TextBlocks.CountAsync(b => b.TranslationGroupId == oldGroupId);
            if (blocksInGroup <= 1) return false;

            var newGroup = new TranslationGroup
            {
                PanelId = block.PanelId,
                SourceText = NormalizeSourceTextForTranslation(GetBestSourceText(block)),
                TranslatedText = string.Empty,
                SplitStrategy = "manual-detach",
                NeedsReview = true
            };

            _applicationDbContext.TranslationGroups.Add(newGroup);
            await _applicationDbContext.SaveChangesAsync();

            block.TranslationGroupId = newGroup.Id;
            await _applicationDbContext.SaveChangesAsync();

            var oldGroup = await _applicationDbContext.TranslationGroups.FindAsync(oldGroupId);
            if (oldGroup != null)
            {
                var remainingBlocks = await _applicationDbContext.TextBlocks
                    .Where(b => b.TranslationGroupId == oldGroupId)
                    .OrderBy(b => b.ReadingOrder)
                    .ToListAsync();

                oldGroup.SourceText = NormalizeSourceTextForTranslation(BuildSourceText(remainingBlocks));
                oldGroup.TranslatedText = string.Empty;
                oldGroup.NeedsReview = true;

                await _applicationDbContext.SaveChangesAsync();
            }

            return true;
        }

        // ---------------------- STATIC HELPERS ----------------------

        private static List<List<TextBlock>> BuildGroupsForPanel(Panel panel, List<TextBlock> candidateBlocks)
        {
            var result = new List<List<TextBlock>>();
            if (!candidateBlocks.Any()) return result;

            var ordered = candidateBlocks.OrderBy(b => b.ReadingOrder).ThenBy(b => b.Y1).ThenBy(b => b.X1).ToList();
            var currentGroup = new List<TextBlock> { ordered[0] };

            for (int i = 1; i < ordered.Count; i++)
            {
                var previous = ordered[i - 1];
                var current = ordered[i];

                bool sameType = string.Equals(previous.TextType, current.TextType, StringComparison.OrdinalIgnoreCase);
                bool isContinuing = sameType && IsSentenceContinuing(previous);

                bool shouldSplit = !sameType ||
                                   ShouldKeepSeparateAsUiStack(previous) ||
                                   ShouldKeepSeparateAsUiStack(current);

                if (!shouldSplit)
                {
                    if (isContinuing)
                    {
                        if (IsTooFarVertically(previous, current, 2.5) || IsTooFarHorizontally(previous, current, 2.0))
                            shouldSplit = true;
                    }
                    else
                    {
                        if (IsTooFarVertically(previous, current, 1.0) || IsTooFarHorizontally(previous, current, 1.0))
                            shouldSplit = true;
                    }
                }

                if (shouldSplit)
                {
                    result.Add(currentGroup);
                    currentGroup = new List<TextBlock> { current };
                    continue;
                }

                currentGroup.Add(current);
            }

            if (currentGroup.Any()) result.Add(currentGroup);
            return result;
        }

        private static bool IsSentenceContinuing(TextBlock block)
        {
            string text = GetBestSourceText(block);
            if (string.IsNullOrWhiteSpace(text)) return false;

            char lastChar = text.TrimEnd().LastOrDefault();
            char[] terminalPunctuation = { '.', '!', '?', '…' };

            return !terminalPunctuation.Contains(lastChar);
        }

        private static string BuildSourceText(List<TextBlock> blocks)
        {
            return string.Join(" ", blocks.OrderBy(b => b.ReadingOrder)
                .Select(GetBestSourceText).Where(s => !string.IsNullOrWhiteSpace(s))
                .Select(NormalizeInlineText)).Trim();
        }

        private static string GetBestSourceText(TextBlock block)
        {
            if (block.CleanedText != null && string.IsNullOrWhiteSpace(block.CleanedText))
            {
                return string.Empty;
            }

            if (!string.IsNullOrWhiteSpace(block.CleanedText))
                return block.CleanedText.Trim();

            return block.OriginalText?.Trim() ?? string.Empty;
        }

        private static string NormalizeInlineText(string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return string.Empty;
            string value = Regex.Replace(text.Trim(), @"\s+", " ");
            return value.Replace(" ,", ",").Replace(" .", ".").Replace(" !", "!").Replace(" ?", "?").Replace(" :", ":").Replace(" ;", ";").Trim();
        }

        private static bool ShouldSkipBlock(TextBlock block, string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return true;

            string normalized = text.Trim().ToLowerInvariant();

            if (normalized.Contains("asurascanscom") ||
                normalized.Contains("asura scans") ||
                normalized.Contains("read at asurascanscom"))
            {
                return true;
            }

            if (IsCreditsNoise(normalized)) return true;
            if (IsMostlyGarbageCreditsTail(normalized)) return true;

            return false;
        }

        private static bool ShouldMarkForReview(TextBlock block, string text)
        {
            if (string.IsNullOrWhiteSpace(text)) return true;
            string normalized = text.Trim().ToLowerInvariant();
            if (IsKnownWatermark(normalized)) return false;
            if (normalized.Length <= 2) return true;
            return LooksLikeBrokenOcrWord(normalized) || HasTooMuchSymbolNoise(normalized) || HasSuspiciousDigitLetterMix(normalized) || HasLongUnbrokenToken(normalized) || HasTooManyLikelyOcrTypos(normalized);
        }

        private static bool ShouldKeepSeparateAsUiStack(TextBlock block)
        {
            string text = (block.CleanedText ?? block.OriginalText ?? string.Empty).Trim();
            if (string.IsNullOrWhiteSpace(text)) return false;
            if (!string.Equals(block.TextType, "narration", StringComparison.OrdinalIgnoreCase)) return false;
            if (Regex.IsMatch(text, @"^\[.*\]$")) return true;
            if (Regex.IsMatch(text, @"^(achievement quest|class skill|quest reward|time limit|system)\b", RegexOptions.IgnoreCase)) return true;
            if (text.EndsWith(":", StringComparison.Ordinal)) return true;
            if (text.Length <= 40 && Regex.IsMatch(text, @"^(achievement|quest|reward|limit|successor)\b", RegexOptions.IgnoreCase)) return true;
            return false;
        }

        private static bool IsTooFarVertically(TextBlock prev, TextBlock curr, double multiplier = 1.0)
        {
            int gap = curr.Y1 - prev.Y2;
            int refHeight = Math.Min(Math.Max(1, prev.Y2 - prev.Y1), Math.Max(1, curr.Y2 - curr.Y1));
            return gap > Math.Max(45 * multiplier, (refHeight * 0.9) * multiplier);
        }

        private static bool IsTooFarHorizontally(TextBlock prev, TextBlock curr, double multiplier = 1.0)
        {
            int offset = Math.Abs(curr.X1 - prev.X1);
            int refWidth = Math.Min(Math.Max(1, prev.X2 - prev.X1), Math.Max(1, curr.X2 - curr.X1));
            return offset > Math.Max(140 * multiplier, (refWidth / 2.0) * multiplier);
        }

        private static bool IsKnownWatermark(string text) =>
            text.Contains("asurascanscom") || text.Contains("asura scans") || text.Contains("read at asurascanscom") || text.Contains("for the fastest releases");

        private static bool IsCreditsNoise(string text) =>
            text.Contains("dream toon") || text.Contains("dreamtoon") || text.Contains("exten studio") || text.Contains("kvlt");

        private static bool IsMostlyGarbageCreditsTail(string text)
        {
            if (text.Length < 12) return false;
            int alnum = text.Count(char.IsLetterOrDigit);
            double ratio = alnum / (double)text.Length;
            bool manyDigits = text.Count(char.IsDigit) >= 6;
            bool weirdSymbols = Regex.IsMatch(text, @"[{}#=*~]");
            return ratio < 0.65 && manyDigits && weirdSymbols;
        }

        private static bool LooksLikeBrokenOcrWord(string text)
        {
            string[] patterns = { "whv", "yoy", "eahamut", "what3", "conteactor", "coulditbeo", "decisivebattle", "terakandrakerfrom", "thelegend", "thinghappened", "tutorilbegan", "whatwas", "creationss", "alli", "dracons", "pesearch" };
            return patterns.Any(text.Contains);
        }

        private static bool HasTooMuchSymbolNoise(string text) => text.Count(c => !char.IsLetterOrDigit(c) && !char.IsWhiteSpace(c)) / (double)text.Length >= 0.35 || Regex.IsMatch(text, @"[~^_=*{}#]{2,}");
        private static bool HasSuspiciousDigitLetterMix(string text) => Regex.IsMatch(text, @"\b[a-z]*\d+[a-z]+\b") || Regex.IsMatch(text, @"\b[a-z]+\d+[a-z]*\b");
        private static bool HasLongUnbrokenToken(string text) => text.Split(' ', StringSplitOptions.RemoveEmptyEntries).Any(t => t.Length >= 20);
        private static bool HasTooManyLikelyOcrTypos(string text)
        {
            int suspiciousCount = 0;
            if (text.Contains(" i ") || text.EndsWith(" i")) suspiciousCount++;
            if (text.Contains(". .") || text.Contains("?1") || text.Contains("! !")) suspiciousCount++;
            if (Regex.IsMatch(text, @"\b[bcdfghjklmnpqrstvwxyz]{5,}\b")) suspiciousCount++;
            return suspiciousCount >= 2;
        }
    }

    public class BuildGroupsResultDto
    {
        public int ChapterId { get; set; }
        public int GroupsCreated { get; set; }
        public int BlocksAssigned { get; set; }
        public int SkippedBlocks { get; set; }
        public int BlocksMarkedForReview { get; set; }
    }
}