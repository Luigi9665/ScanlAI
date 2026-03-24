using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Models.Enums;
using Microsoft.EntityFrameworkCore;
using System.Linq;

namespace MangaScanlationStudio.Services
{
    public class ChapterService : IChapterService
    {
        private readonly ApplicationDbContext _context;
        private readonly IFileStorageService _fileStorageService;
        private readonly IWebHostEnvironment _env;

        public ChapterService(ApplicationDbContext context, IFileStorageService fileStorageService, IWebHostEnvironment env)
        {
            _context = context;
            _fileStorageService = fileStorageService;
            _env = env;
        }

        public async Task<ChapterResponse> CreateChapterWithRawsAsync(CreateChapterRequest request)
        {
            // 1. Verifica che la serie esista
            var series = await _context.Series.FindAsync(request.SeriesId);
            if (series == null)
                throw new Exception("Serie non trovata."); // Meglio usare la tua custom exception NotFoundException

            // 2. Verifica che il capitolo non esista già
            var existingChapter = await _context.Chapters
                .FirstOrDefaultAsync(c => c.SeriesId == request.SeriesId && c.ChapterNumber == request.ChapterNumber);

            if (existingChapter != null)
                throw new Exception("Capitolo già esistente.");

            // 3. Crea l'entità Capitolo
            var chapter = new Chapter
            {
                SeriesId = request.SeriesId,
                ChapterNumber = request.ChapterNumber,
                CreatedAt = DateTime.UtcNow
            };

            await _context.Chapters.AddAsync(chapter);
            await _context.SaveChangesAsync(); // Salvo per avere l'ID del capitolo

            // 4. Salva le immagini su disco e crea i Panel nel DB
            var panels = new List<Panel>();
            int pageNumber = 1;

            // Ordina i file in base al nome (se arrivano da HakuNeko di solito sono "01.jpg", "02.jpg")
            var sortedFiles = request.RawImages.OrderBy(f => f.FileName).ToList();

            foreach (var file in sortedFiles)
            {
                var relativePath = await _fileStorageService.SaveRawImageAsync(file, series.Title, request.ChapterNumber, pageNumber);

                panels.Add(new Panel
                {
                    ChapterId = chapter.Id,
                    PageNumber = pageNumber,
                    OriginalImagePath = relativePath,
                    UploadedAt = DateTime.UtcNow
                });

                pageNumber++;
            }

            await _context.Panels.AddRangeAsync(panels);
            await _context.SaveChangesAsync();

            // 5. Ritorna la response
            return new ChapterResponse
            {
                Id = chapter.Id,
                SeriesId = chapter.SeriesId,
                SeriesTitle = series.Title,
                ChapterNumber = chapter.ChapterNumber,
                TotalPanels = panels.Count,
                CreatedAt = chapter.CreatedAt
            };
        }

        public async Task<ChapterResponse> GetChapterByIdAsync(int id)
        {
            var chapter = await _context.Chapters
                .Include(c => c.Series)
                .Include(c => c.Panels)
                .FirstOrDefaultAsync(c => c.Id == id);

            if (chapter == null)
                throw new Exception("Capitolo non trovato.");

            return new ChapterResponse
            {
                Id = chapter.Id,
                SeriesId = chapter.SeriesId,
                SeriesTitle = chapter.Series.Title,
                ChapterNumber = chapter.ChapterNumber,
                TotalPanels = chapter.Panels.Count,
                CreatedAt = chapter.CreatedAt
            };
        }

        public async Task<object> GetChapterTextBlocksAsync(int chapterId)
        {
            var panelsData = await _context.Panels
                .Where(p => p.ChapterId == chapterId)
                .OrderBy(p => p.PageNumber)
                .Select(p => new
                {
                    PanelId = p.Id,
                    PageNumber = p.PageNumber,
                    OriginalImagePath = p.OriginalImagePath,
                    SeriesId = p.Chapter.SeriesId,

                    // Coordinate Watermark inline
                    WatermarkX = p.WatermarkX,
                    WatermarkY = p.WatermarkY,
                    WatermarkWidth = p.WatermarkWidth,
                    WatermarkHeight = p.WatermarkHeight,
                    WatermarkSource = p.WatermarkSource,
                    IsWatermarkConfirmed = p.IsWatermarkConfirmed,

                    // NUOVI CAMPI CREDITS
                    CreditsX = p.CreditsX,
                    CreditsY = p.CreditsY,
                    CreditsWidth = p.CreditsWidth,
                    CreditsHeight = p.CreditsHeight,
                    IsCreditsConfirmed = p.IsCreditsConfirmed,

                    TextBlocks = p.TextBlocks
                    .OrderBy(tb => tb.Y1)
                    .Select(tb => new
                    {
                        Id = tb.Id,
                        OriginalText = tb.CleanedText,
                        TranslatedText = tb.TranslatedText,
                        X1 = tb.X1,
                        Y1 = tb.Y1,
                        X2 = tb.X2,
                        Y2 = tb.Y2,
                        TextType = tb.TextType,
                        HexColor = tb.HexColor,
                        GradientStartHex = tb.GradientStartHex, // AGGIUNTO
                        GradientEndHex = tb.GradientEndHex,     // AGGIUNTO
                        IsItalic = tb.IsItalic,
                        IsBold = tb.IsBold,
                        HasOutline = tb.HasOutline,
                        NeedsReview = tb.NeedsReview
                    })
                    .ToList()

                })
                .ToListAsync();

            return panelsData;
        }




        public async Task<bool> ResetChapterTextBlocksAsync(int chapterId)
        {
            // Cerca solo i TextBlock che appartengono ai pannelli di questo specifico capitolo
            var textBlocksToDelete = await _context.TextBlocks
                .Include(tb => tb.Panel)
                .Where(tb => tb.Panel.ChapterId == chapterId)
                .ToListAsync();

            if (textBlocksToDelete.Any())
            {
                // Rimuove SOLO le righe di testo
                _context.TextBlocks.RemoveRange(textBlocksToDelete);
                await _context.SaveChangesAsync();
            }

            return true;
        }

        public async Task<PagedResultDto<ChapterListResponse>> GetEditorDashboardChaptersAsync(int pageNumber, int pageSize, ChapterStatus? statusFilter)
        {
            var query = _context.Chapters
                .Include(c => c.Series)
                .Where(c => !c.IsDeleted)
                .AsQueryable();

            if (statusFilter.HasValue)
            {
                query = query.Where(c => c.Status == statusFilter.Value);
            }

            int totalCount = await query.CountAsync();

            var items = await query
                .OrderByDescending(c => c.CreatedAt)
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .Select(c => new ChapterListResponse
                {
                    Id = c.Id,
                    SeriesId = c.SeriesId,
                    SeriesTitle = c.Series.Title,
                    ChapterNumber = c.ChapterNumber,
                    Status = c.Status,
                    CreatedAt = c.CreatedAt
                })
                .ToListAsync();

            return new PagedResultDto<ChapterListResponse>
            {
                Items = items,
                TotalItems = totalCount,
                Page = pageNumber,
                PageSize = pageSize
            };
        }


        // Fase 1 — salva correzioni testo OCR
        public async Task UpdateTextBlocksOriginalTextAsync(List<UpdateTextBlockRequest> updates)
        {
            var ids = updates.Select(u => u.Id).ToList();

            var textBlocks = await _context.TextBlocks
                .Where(tb => ids.Contains(tb.Id))
                .ToListAsync();

            foreach (var tb in textBlocks)
            {
                var update = updates.First(u => u.Id == tb.Id);

                tb.CleanedText = update.OriginalText ?? string.Empty;

                var normalizedTextType = NormalizeTextType(update.TextType);
                var resolvedStyle = ResolveStyleFlags(normalizedTextType);

                tb.TextType = normalizedTextType;
                tb.HexColor = string.IsNullOrWhiteSpace(update.HexColor)
                    ? "#000000"
                    : update.HexColor.Trim().ToUpperInvariant();

                // SALVA I COLORI DEL GRADIENTE (pulendo spazi vuoti o null)
                tb.GradientStartHex = string.IsNullOrWhiteSpace(update.GradientStartHex)
                    ? null
                    : update.GradientStartHex.Trim().ToUpperInvariant();

                tb.GradientEndHex = string.IsNullOrWhiteSpace(update.GradientEndHex)
                    ? null
                    : update.GradientEndHex.Trim().ToUpperInvariant();

                tb.IsItalic = resolvedStyle.isItalic;
                tb.IsBold = resolvedStyle.isBold;
                tb.HasOutline = update.HasOutline;
            }


            await _context.SaveChangesAsync();
        }



        // Fase 2 — salva posizione watermark di ogni panel
        public async Task UpdatePanelWatermarksAsync(List<UpdatePanelWatermarkRequest> updates)
        {
            var panelIds = updates.Select(u => u.PanelId).ToList();

            var panels = await _context.Panels
                .Where(p => panelIds.Contains(p.Id))
                .ToListAsync();

            foreach (var panel in panels)
            {
                var update = updates.First(u => u.PanelId == panel.Id);
                panel.WatermarkX = update.WatermarkX;
                panel.WatermarkY = update.WatermarkY;
                panel.WatermarkWidth = update.WatermarkWidth;
                panel.WatermarkHeight = update.WatermarkHeight;
                panel.IsWatermarkConfirmed = update.IsConfirmed;

                // Segniamo che questo panel è stato revisionato manualmente
                if (update.IsConfirmed)
                    panel.WatermarkSource = WatermarkSource.Manual;
            }

            await _context.SaveChangesAsync();
        }

        // Fase 3 — salva posizione dei credits (megabox di fine capitolo) di ogni panel
        public async Task UpdatePanelCreditsAsync(List<UpdatePanelCreditsRequest> updates)
        {
            var panelIds = updates.Select(u => u.PanelId).ToList();

            var panels = await _context.Panels
                .Where(p => panelIds.Contains(p.Id))
                .ToListAsync();

            foreach (var panel in panels)
            {
                var update = updates.First(u => u.PanelId == panel.Id);
                panel.CreditsX = update.CreditsX;
                panel.CreditsY = update.CreditsY;
                panel.CreditsWidth = update.CreditsWidth;
                panel.CreditsHeight = update.CreditsHeight;
                panel.IsCreditsConfirmed = update.IsConfirmed;
            }

            await _context.SaveChangesAsync();
        }


        // Avanza lo stato a ReadyForTypeset se tutto è approvato
        public async Task<bool> CompleteRevisionAsync(int chapterId)
        {
            var chapter = await _context.Chapters
                .Include(c => c.Panels)
                .FirstOrDefaultAsync(c => c.Id == chapterId);

            if (chapter == null)
                throw new Exception("Capitolo non trovato.");

            if (chapter.Status != ChapterStatus.PendingRevision)
                throw new Exception("Il capitolo non è in fase di revisione.");

            // Verifica che tutti i panel abbiano il watermark confermato
            bool allWatermarksConfirmed = chapter.Panels.All(p =>
                p.WatermarkSource == WatermarkSource.AutoDetected ||
                p.WatermarkSource == WatermarkSource.Manual);

            if (!allWatermarksConfirmed)
                throw new Exception("Non tutti i panel hanno il watermark confermato.");

            chapter.Status = ChapterStatus.ReadyForTypeset;
            await _context.SaveChangesAsync();

            return true;
        }

        private static string NormalizeTextType(string? value)
        {
            var normalized = (value ?? string.Empty).Trim().ToLowerInvariant();

            return normalized switch
            {
                "thought" => "thought",
                "narration" => "narration",
                _ => "dialogue"
            };
        }

        private static (bool isItalic, bool isBold) ResolveStyleFlags(string textType)
        {
            return textType switch
            {
                "thought" => (true, false),
                "narration" => (false, true),
                _ => (false, false)
            };
        }

        public async Task<bool> ForceUnlockChapterAsync(int chapterId)
        {
            var chapter = await _context.Chapters.FindAsync(chapterId);

            if (chapter == null)
            {
                throw new KeyNotFoundException("Capitolo non trovato.");
            }

            bool stateChanged = false;

            // Se è bloccato in OCR, riportalo a Uploaded per poter riavviare l'analisi
            if (chapter.Status == ChapterStatus.OcrProcessing)
            {
                chapter.Status = ChapterStatus.Uploaded;
                stateChanged = true;
            }
            // Se è bloccato nel Cleaning o Typesetting, riportalo a ReadyForTypeset
            else if (chapter.Status == ChapterStatus.Cleaning || chapter.Status == ChapterStatus.Typesetting)
            {
                chapter.Status = ChapterStatus.ReadyForTypeset;
                stateChanged = true;
            }

            // Se lo stato non era bloccante, ritorniamo false per gestire l'errore nel controller
            if (!stateChanged)
            {
                return false;
            }

            await _context.SaveChangesAsync();
            return true;
        }


        // --- NUOVI METODI PER GESTIONE CHAPTER ---

        public async Task<ChapterResponse?> RevertChapterStatusAsync(int chapterId, ChapterStatus newStatus)
        {
            var chapter = await _context.Chapters
                .Include(c => c.Series)
                .Include(c => c.Panels)
                    .ThenInclude(p => p.TextBlocks)
                .FirstOrDefaultAsync(c => c.Id == chapterId);

            if (chapter == null) return null;

            // 1. Non si può andare in uno stato "di sistema"
            if (newStatus == ChapterStatus.OcrProcessing ||
                newStatus == ChapterStatus.Cleaning ||
                newStatus == ChapterStatus.Typesetting)
            {
                throw new InvalidOperationException("Non puoi forzare manualmente uno stato di transizione/elaborazione.");
            }

            // 2. Non si può avanzare manualmente lo stato
            if (newStatus >= chapter.Status)
            {
                throw new InvalidOperationException("Puoi solo far regredire lo stato di un capitolo con questa operazione.");
            }

            // Se torniamo a ReadyForTypeset (4) o meno ⇒ invalida i pannelli finali
            if (newStatus <= ChapterStatus.ReadyForTypeset && chapter.Panels != null)
            {
                foreach (var panel in chapter.Panels)
                {
                    if (!string.IsNullOrEmpty(panel.TranslatedImagePath))
                    {
                        DeleteFileIfExists(panel.TranslatedImagePath);
                        panel.TranslatedImagePath = null;
                    }
                }
            }

            // Se torniamo a PendingRevision (2) o meno ⇒ invalida cleaning + traduzioni
            if (newStatus <= ChapterStatus.PendingRevision && chapter.Panels != null)
            {
                foreach (var panel in chapter.Panels)
                {
                    if (!string.IsNullOrEmpty(panel.CleanedImagePath))
                    {
                        DeleteFileIfExists(panel.CleanedImagePath);
                        panel.CleanedImagePath = null;
                    }

                    if (panel.TextBlocks != null)
                    {
                        foreach (var tb in panel.TextBlocks)
                        {
                            // Torniamo indietro prima della traduzione/typeset
                            tb.TranslatedText = string.Empty;
                            tb.CleanedText = tb.OriginalText;
                            tb.NeedsReview = true;
                        }
                    }
                }
            }

            // Se torniamo a Uploaded (0) ⇒ reset completo testo
            if (newStatus == ChapterStatus.Uploaded && chapter.Panels != null)
            {
                foreach (var panel in chapter.Panels)
                {
                    if (panel.TextBlocks != null)
                    {
                        foreach (var tb in panel.TextBlocks)
                        {
                            tb.CleanedText = tb.OriginalText;
                            tb.TranslatedText = string.Empty;
                            tb.NeedsReview = true;
                        }
                    }
                }
            }

            chapter.Status = newStatus;
            _context.Chapters.Update(chapter);
            await _context.SaveChangesAsync();

            return new ChapterResponse
            {
                Id = chapter.Id,
                SeriesId = chapter.SeriesId,
                SeriesTitle = chapter.Series?.Title ?? string.Empty,
                ChapterNumber = chapter.ChapterNumber,
                TotalPanels = chapter.Panels?.Count ?? 0,
                CreatedAt = chapter.CreatedAt
            };
        }


        public async Task<bool> DeleteChapterAsync(int chapterId)
        {
            // TextBlock.PanelId ha DeleteBehavior.Restrict (dal global loop nel DbContext).
            // Carichiamo l'intera gerarchia ed eliminiamo i TextBlock esplicitamente
            // prima di rimuovere Panel e Chapter, per evitare la violazione del vincolo FK.
            var chapter = await _context.Chapters
                .Include(c => c.Panels)
                    .ThenInclude(p => p.TextBlocks)
                .Include(c => c.Panels)
                    .ThenInclude(p => p.TranslationGroups)
                        .ThenInclude(tg => tg.TextBlocks)
                .FirstOrDefaultAsync(c => c.Id == chapterId);

            if (chapter == null) return false;

            // Elimina i file fisici
            foreach (var panel in chapter.Panels)
            {
                DeleteFileIfExists(panel.OriginalImagePath);
                DeleteFileIfExists(panel.CleanedImagePath);
                DeleteFileIfExists(panel.TranslatedImagePath);
            }

            // Rimuovi TextBlocks esplicitamente (PanelId è Restrict in DB)
            foreach (var panel in chapter.Panels)
            {
                _context.TextBlocks.RemoveRange(panel.TextBlocks);

                foreach (var tg in panel.TranslationGroups)
                    _context.TextBlocks.RemoveRange(tg.TextBlocks);
            }

            // Chapter → Panels → TranslationGroups verranno rimossi in cascade EF
            _context.Chapters.Remove(chapter);
            await _context.SaveChangesAsync();

            return true;
        }

        private void DeleteFileIfExists(string? relativePath)
        {
            if (string.IsNullOrEmpty(relativePath)) return;

            var normalized = relativePath
                .TrimStart('/', '\\')
                .Replace('/', Path.DirectorySeparatorChar)
                .Replace('\\', Path.DirectorySeparatorChar);

            var fullPath = Path.Combine(_env.WebRootPath, normalized);

            if (!File.Exists(fullPath)) return;

            try
            {
                File.Delete(fullPath);
            }
            catch
            {
                // log se vuoi, ma non esplodere
            }
        }


    }
}
