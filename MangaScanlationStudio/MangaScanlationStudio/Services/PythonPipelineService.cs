using MangaScanlationStudio.Hubs;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Models.Enums;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using System.Diagnostics;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace MangaScanlationStudio.Services
{
    public class PythonPipelineService : ServiceBase, IPythonPipelineService
    {
        private readonly IWebHostEnvironment env;
        private readonly ILogger<PythonPipelineService> logger;
        private readonly WatermarkDetectionService watermarkDetectionService;
        private readonly IHubContext<PipelineHub> hubContext;
        private readonly OcrNormalizationService ocrNormalizationService;
        private readonly ITypesetterPayloadBuilder typesetterPayloadBuilder;
        private readonly ITypesetterPayloadValidator typesetterPayloadValidator;

        private readonly string pythonScriptsPath;
        private readonly string pythonExe;

        public PythonPipelineService(
            ApplicationDbContext context,
            IConfiguration configuration,
            IWebHostEnvironment env,
            ILogger<PythonPipelineService> logger,
            WatermarkDetectionService watermarkDetectionService,
            IHubContext<PipelineHub> hubContext,
            OcrNormalizationService ocrNormalizationService,
            ITypesetterPayloadBuilder typesetterPayloadBuilder,
            ITypesetterPayloadValidator typesetterPayloadValidator) : base(context)
        {
            pythonScriptsPath = configuration["Pipeline:ScriptsPath"] ?? "/app/PythonScripts";
            pythonExe = configuration["Pipeline:PythonExe"] ?? "python3";

            this.env = env;
            this.logger = logger;
            this.watermarkDetectionService = watermarkDetectionService;
            this.hubContext = hubContext;
            this.ocrNormalizationService = ocrNormalizationService;
            this.typesetterPayloadBuilder = typesetterPayloadBuilder;
            this.typesetterPayloadValidator = typesetterPayloadValidator;
        }

        // ------------------- SIGNALR FRONTEND -------------------
        private async Task NotifyFrontendAsync(int chapterId, string phase, int progress, string message)
        {
            try
            {
                await hubContext.Clients.Group($"chapter_{chapterId}").SendAsync("ReceivePipelineUpdate", new
                {
                    phase,
                    progress,
                    message
                });
            }
            catch (Exception ex)
            {
                logger.LogWarning("Impossibile inviare notifica SignalR: {Message}", ex.Message);
            }
        }

        private async Task NotifyPanelAsync(int chapterId, string phase, int panelIndex, int totalPanels, string action)
        {
            int progressStart = 0, progressEnd = 0;
            switch (phase)
            {
                case "ocr": progressStart = 0; progressEnd = 50; break;
                case "watermark": progressStart = 50; progressEnd = 90; break;
                case "cleaning": progressStart = 0; progressEnd = 100; break;
                case "typesetting": progressStart = 0; progressEnd = 100; break;
            }

            // Calcolo esatto per non far sbalzare la barra
            int progress = progressStart + (int)(((panelIndex + 1) / (double)totalPanels) * (progressEnd - progressStart));

            // Limitiamo a 99 per non triggerare il "done" prematuro
            if (progress >= 100 && phase != "done") progress = 99;

            await NotifyFrontendAsync(chapterId, phase, progress, $"Pannello {panelIndex + 1}/{totalPanels}: {action}");
        }

        // ------------------- OCR -------------------
        public async Task<bool> RunFullAnalysisOnChapterAsync(int chapterId)
        {
            var chapter = await _applicationDbContext.Chapters
                .Include(c => c.Panels)
                    .ThenInclude(p => p.TextBlocks)
                .FirstOrDefaultAsync(c => c.Id == chapterId);

            if (chapter == null) throw new Exception("Capitolo non trovato.");
            if (chapter.Status != ChapterStatus.Uploaded) throw new Exception("Analisi disponibile solo su capitoli appena caricati.");

            chapter.Status = ChapterStatus.OcrProcessing;
            await SaveChangeAsync();

            try
            {
                var panelsList = chapter.Panels.OrderBy(p => p.PageNumber).ToList();
                int totalPanels = panelsList.Count;
                await NotifyFrontendAsync(chapterId, "ocr", 0, $"Inizio OCR su {totalPanels} panel");

                // ── Fase 1: OCR principale (YOLO + EasyOCR) ──────────────────────────
                for (int i = 0; i < totalPanels; i++)
                {
                    var panel = panelsList[i];
                    if (string.IsNullOrEmpty(panel.OriginalImagePath)) continue;

                    await NotifyPanelAsync(chapterId, "ocr", i, totalPanels, "inizio OCR");

                    string fullImagePath = Path.Combine(env.WebRootPath, panel.OriginalImagePath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar));
                    string jsonFilePath = Path.Combine(Path.GetDirectoryName(fullImagePath)!, $"ocr_{Path.GetFileNameWithoutExtension(fullImagePath)}.json");

                    await ExecutePythonProcessAsync("ocr_yolo_text.py", $"--image \"{fullImagePath}\" --output \"{jsonFilePath}\"", chapterId, "ocr");

                    if (File.Exists(jsonFilePath))
                    {
                        var ocrResults = JsonSerializer.Deserialize<List<OcrResultDto>>(await File.ReadAllTextAsync(jsonFilePath));
                        if (ocrResults != null)
                        {
                            var textBlocks = ocrResults.Select(o => ocrNormalizationService.MapToCanonicalTextBlock(panel.Id, o)).ToList();
                            await _applicationDbContext.TextBlocks.AddRangeAsync(textBlocks);
                            await SaveChangeAsync();
                        }
                        File.Delete(jsonFilePath);
                    }

                    await NotifyPanelAsync(chapterId, "ocr", i, totalPanels, "completato OCR");
                }

                // ── Fase 2: Rilevamento testo grande (shout/SFX non catturati da YOLO) ──
                await NotifyFrontendAsync(chapterId, "ocr", 46, "Rilevamento testo grande in corso...");

                for (int i = 0; i < totalPanels; i++)
                {
                    var panel = panelsList[i];
                    if (string.IsNullOrEmpty(panel.OriginalImagePath)) continue;

                    string fullImagePath = Path.Combine(env.WebRootPath, panel.OriginalImagePath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar));
                    string largeJsonPath = Path.Combine(Path.GetDirectoryName(fullImagePath)!, $"largetext_{Path.GetFileNameWithoutExtension(fullImagePath)}.json");
                    string existingBoxesPath = Path.Combine(Path.GetDirectoryName(fullImagePath)!, $"existing_boxes_{panel.Id}.json");

                    // Recupera i box già rilevati dalla fase 1 per escluderli
                    var existingBoxes = await _applicationDbContext.TextBlocks
                        .Where(tb => tb.PanelId == panel.Id)
                        .Select(tb => new[] { tb.X1, tb.Y1, tb.X2, tb.Y2 })
                        .ToListAsync();

                    await File.WriteAllTextAsync(existingBoxesPath, JsonSerializer.Serialize(existingBoxes));

                    await ExecutePythonProcessAsync(
                        "ocr_large_text.py",
                        $"--image \"{fullImagePath}\" --output \"{largeJsonPath}\" --existing-boxes \"{existingBoxesPath}\"",
                        chapterId, "ocr");

                    if (File.Exists(existingBoxesPath)) File.Delete(existingBoxesPath);

                    if (File.Exists(largeJsonPath))
                    {
                        var largeResults = JsonSerializer.Deserialize<List<OcrResultDto>>(await File.ReadAllTextAsync(largeJsonPath));
                        if (largeResults != null && largeResults.Count > 0)
                        {
                            var largeBlocks = largeResults.Select(o =>
                            {
                                var tb = ocrNormalizationService.MapToCanonicalTextBlock(panel.Id, o);
                                // Forza review manuale: testo vuoto, utente deve inserirlo
                                tb.NeedsReview = true;
                                tb.OriginalText = string.Empty;
                                tb.CleanedText = string.Empty;
                                return tb;
                            }).ToList();

                            await _applicationDbContext.TextBlocks.AddRangeAsync(largeBlocks);
                            await SaveChangeAsync();
                            logger.LogInformation("Panel {PanelId}: rilevate {Count} regioni di testo grande", panel.Id, largeBlocks.Count);
                        }
                        File.Delete(largeJsonPath);
                    }
                }

                // ── Fase 3: Watermark detection ───────────────────────────────────────
                await NotifyFrontendAsync(chapterId, "ocr", 50, "Rilevamento watermark in corso...");

                for (int i = 0; i < totalPanels; i++)
                {
                    await NotifyPanelAsync(chapterId, "watermark", i, totalPanels, "inizio rilevamento watermark");
                    await watermarkDetectionService.DetectForPanelAsync(panelsList[i].Id);
                    await NotifyPanelAsync(chapterId, "watermark", i, totalPanels, "completato rilevamento watermark");
                }

                await NotifyFrontendAsync(chapterId, "ocr", 100, "Analisi OCR completata. In attesa di revisione.");
                chapter.Status = ChapterStatus.PendingRevision;
                await NotifyFrontendAsync(chapterId, "done", 100, "Analisi OCR completata. Preparazione revisione...");
                await SaveChangeAsync();

                return true;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Errore critico OCR/Watermark capitolo {ChapterId}", chapterId);
                chapter.Status = ChapterStatus.Uploaded;
                await SaveChangeAsync();
                await NotifyFrontendAsync(chapterId, "idle", 0, "Errore durante l'elaborazione OCR.");
                throw;
            }
        }

        // ------------------- INPAINTING / CLEANING -------------------
        public async Task<bool> RunInpaintingForChapterAsync(int chapterId, bool isFinalStep = true)
        {
            try
            {
                var chapter = await _applicationDbContext.Chapters
                    .Include(c => c.Panels)
                    .FirstOrDefaultAsync(c => c.Id == chapterId);

                if (chapter == null) return false;

                chapter.Status = ChapterStatus.Cleaning;
                await SaveChangeAsync();

                var panelsList = chapter.Panels.OrderBy(p => p.PageNumber).ToList();
                int totalPanels = panelsList.Count;

                await NotifyFrontendAsync(chapterId, "cleaning", 5, $"Inizio pulizia su {totalPanels} panel");

                var rawPayload = await typesetterPayloadBuilder.BuildChapterPayloadAsync(chapterId, useCleanedImages: false);

                var cleanerPayload = rawPayload.Select(panel => new
                {
                    PanelId = panel.PanelId,
                    OriginalImagePath = panel.OriginalImagePath,
                    ImagePath = panel.OriginalImagePath,
                    OutputPath = string.IsNullOrEmpty(panel.OriginalImagePath)
                        ? null
                        : panel.OriginalImagePath.Replace(Path.GetExtension(panel.OriginalImagePath), $"_cleaned{Path.GetExtension(panel.OriginalImagePath)}"),
                    TextBlocks = panel.TextBlocks
                }).ToList();

                string payloadJson = JsonSerializer.Serialize(cleanerPayload, new JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
                string jsonPath = Path.Combine(pythonScriptsPath, "cleaning_payload.json");
                await File.WriteAllTextAsync(jsonPath, payloadJson);

                for (int i = 0; i < totalPanels; i++)
                {
                    var dbPanel = panelsList[i];
                    if (string.IsNullOrEmpty(dbPanel.OriginalImagePath)) continue;

                    string extension = Path.GetExtension(dbPanel.OriginalImagePath);
                    dbPanel.CleanedImagePath = dbPanel.OriginalImagePath.Replace(extension, $"_cleaned{extension}");
                }

                await NotifyFrontendAsync(chapterId, "cleaning", 15, "Caricamento modello AI in GPU...");

                bool success = await ExecutePythonProcessAsync("clean_image.py", $"--json \"{jsonPath}\"", chapterId, "cleaning");

                if (!success)
                {
                    logger.LogError("Il processo di inpainting Python ha restituito un errore.");
                    await NotifyFrontendAsync(chapterId, "error", 0, "Errore durante la pulizia. Controlla i log di Python.");
                    return false;
                }

                if (File.Exists(jsonPath)) File.Delete(jsonPath);

                chapter.Status = ChapterStatus.ReadyForTypeset;
                await SaveChangeAsync();

                if (isFinalStep)
                {
                    await NotifyFrontendAsync(chapterId, "done", 100, "Pulizia completata con successo!");
                }
                else
                {
                    await NotifyFrontendAsync(chapterId, "cleaning", 100, "Pulizia completata! Avvio Typesetting...");
                }

                return true;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Errore fatale in RunInpaintingForChapterAsync.");
                await NotifyFrontendAsync(chapterId, "error", 0, $"Errore critico C#: {ex.Message}");
                throw;
            }
        }

        // ------------------- TYPESETTING -------------------
        public async Task<bool> RunTypesettingForChapterAsync(int chapterId, bool isFinalStep = true)
        {
            try
            {
                var chapter = await _applicationDbContext.Chapters
                    .Include(c => c.Panels)
                    .FirstOrDefaultAsync(c => c.Id == chapterId);

                if (chapter == null) return false;

                chapter.Status = ChapterStatus.Typesetting;
                await SaveChangeAsync();

                var panelsList = chapter.Panels.OrderBy(p => p.PageNumber).ToList();
                int totalPanels = panelsList.Count;

                await NotifyFrontendAsync(chapterId, "typesetting", 5, $"Inizio typesetting su {totalPanels} panel");

                // 1. GENERA IL JSON COMPLETO (Senza select anonimo, così ha i Watermark e Credits)
                var rawPayload = await typesetterPayloadBuilder.BuildChapterPayloadAsync(chapterId, useCleanedImages: true);

                string typesetPayloadJson = JsonSerializer.Serialize(rawPayload, new JsonSerializerOptions { WriteIndented = true, PropertyNamingPolicy = JsonNamingPolicy.CamelCase });
                string typesetJsonPath = Path.Combine(pythonScriptsPath, "typesetting_payload.json");
                await File.WriteAllTextAsync(typesetJsonPath, typesetPayloadJson);

                // 2. AGGIORNA IL DATABASE
                for (int i = 0; i < totalPanels; i++)
                {
                    var dbPanel = panelsList[i];
                    if (!string.IsNullOrEmpty(dbPanel.CleanedImagePath))
                    {
                        dbPanel.TranslatedImagePath = dbPanel.CleanedImagePath.Replace("_cleaned", "_final");
                    }
                }

                await NotifyFrontendAsync(chapterId, "typesetting", 15, "Avvio rendering testi...");

                // 3. ESEGUI SCRIPT PYTHON
                bool success = await ExecutePythonProcessAsync("typesetter.py", $"--json \"{typesetJsonPath}\"", chapterId, "typesetting");

                if (!success)
                {
                    logger.LogError("Il Typesetter Python ha restituito un errore.");
                    await NotifyFrontendAsync(chapterId, "error", 0, "Errore durante il typesetting.");
                    return false;
                }

                if (File.Exists(typesetJsonPath)) File.Delete(typesetJsonPath);

                chapter.Status = ChapterStatus.Published;
                await SaveChangeAsync();

                if (isFinalStep)
                {
                    await NotifyFrontendAsync(chapterId, "done", 100, "Typesetting completato! Capitolo pubblicato.");
                }

                return true;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Errore fatale in RunTypesettingForChapterAsync.");
                await NotifyFrontendAsync(chapterId, "error", 0, $"Errore critico C#: {ex.Message}");
                throw;
            }
        }


        // ------------------- HELPER PYTHON -------------------
        private async Task<bool> ExecutePythonProcessAsync(string scriptName, string arguments, int chapterId, string phase)
        {
            var tcs = new TaskCompletionSource<bool>();
            string scriptPath = Path.Combine(pythonScriptsPath, scriptName);

            var psi = new ProcessStartInfo
            {
                FileName = pythonExe,
                Arguments = $"{scriptPath} {arguments}",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = pythonScriptsPath
            };

            using var process = new Process { StartInfo = psi, EnableRaisingEvents = true };

            // Questa variabile tiene traccia dell'ultimo progresso inviato da Python
            // per evitare sbalzi se C# e Python non sono allineati.
            int lastPythonProgress = -1;

            process.OutputDataReceived += (s, e) =>
            {
                if (string.IsNullOrEmpty(e.Data)) return;
                logger.LogInformation("[PYTHON] {Message}", e.Data);

                // Cerchiamo "(X di Y)" nel testo di Python (utile per Cleaner e Typesetter batch)
                var match = Regex.Match(e.Data, @"\((\d+)\s+di\s+(\d+)\)");
                if (match.Success)
                {
                    int current = int.Parse(match.Groups[1].Value);
                    int total = int.Parse(match.Groups[2].Value);

                    // Inizia dal 15% (riservato al setup iniziale) e scala fino al 99%
                    int progress = 15 + (int)((current / (double)total) * 84);

                    if (progress > lastPythonProgress)
                    {
                        lastPythonProgress = progress;
                        _ = NotifyFrontendAsync(chapterId, phase, progress, e.Data);
                    }
                }
                else
                {
                    // Se Python ci manda un log testuale generico, NON tocchiamo la percentuale!
                    // Passiamo -1 (oppure usiamo l'ultimo valore noto) in modo che il frontend
                    // aggiorni solo il testo del messaggio senza abbassare la barra.
                    _ = NotifyFrontendAsync(chapterId, phase, lastPythonProgress > 0 ? lastPythonProgress : -1, e.Data);
                }
            };

            process.ErrorDataReceived += (s, e) =>
            {
                if (!string.IsNullOrEmpty(e.Data)) logger.LogError("[PYTHON ERR] {Error}", e.Data);
            };

            process.Exited += (s, e) => tcs.SetResult(process.ExitCode == 0);

            process.Start();
            process.BeginOutputReadLine();
            process.BeginErrorReadLine();

            return await tcs.Task;
        }
    }
}
