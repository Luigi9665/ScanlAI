using MangaScanlationStudio.Interfaces.Sources;
using MangaScanlationStudio.Models.DTOs.Sources;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Models.Enums;
using Microsoft.EntityFrameworkCore;
using System;

namespace MangaScanlationStudio.Services.Sources
{
    public class SeriesImportService : ISeriesImportService
    {
        private readonly ApplicationDbContext _db;
        private readonly IMangaDexService _mangaDex;
        private readonly IImageStorageService _imageStorage;
        private readonly ILogger<SeriesImportService> _logger;

        public SeriesImportService(
            ApplicationDbContext db,
            IMangaDexService mangaDex,
            IImageStorageService imageStorage,
            ILogger<SeriesImportService> logger)
        {
            _db = db;
            _mangaDex = mangaDex;
            _imageStorage = imageStorage;
            _logger = logger;
        }

        // ─────────────────────────────────────────────
        // COLLEGA SERIE AL MANGADEX ID
        // ─────────────────────────────────────────────
        public async Task LinkSeriesAsync(
            LinkSeriesToMangaDexRequest request, CancellationToken ct = default)
        {
            var series = await _db.Series.FindAsync(new object[] { request.SeriesId }, ct)
                ?? throw new InvalidOperationException($"Serie {request.SeriesId} non trovata.");

            series.MangaDexId = request.MangaDexId;
            await _db.SaveChangesAsync(ct);

            _logger.LogInformation("Serie {SeriesId} collegata a MangaDex {MangaDexId}",
                request.SeriesId, request.MangaDexId);
        }

        // ─────────────────────────────────────────────
        // IMPORTA / AGGIORNA METADATI SERIE
        // ─────────────────────────────────────────────
        public async Task ImportSeriesMetadataAsync(
            ImportSeriesMetadataRequest request, CancellationToken ct = default)
        {
            var series = await _db.Series
                .Include(s => s.Genres)
                .FirstOrDefaultAsync(s => s.Id == request.SeriesId, ct)
                ?? throw new InvalidOperationException($"Serie {request.SeriesId} non trovata.");

            var detail = await _mangaDex.GetSeriesDetailAsync(request.MangaDexId, ct)
                ?? throw new InvalidOperationException($"MangaDex ID {request.MangaDexId} non trovato.");

            // ── Titolo ──
            if (request.OverwriteExisting || string.IsNullOrEmpty(series.Title))
                series.Title = detail.TitleEn;

            if (request.OverwriteExisting || string.IsNullOrEmpty(series.OriginalTitle))
                series.OriginalTitle = detail.TitleOriginal;

            // ── Descrizione ──
            if (request.OverwriteExisting || string.IsNullOrEmpty(series.Description))
                series.Description = detail.DescriptionIt ?? detail.DescriptionEn ?? "";

            if (request.OverwriteExisting || string.IsNullOrEmpty(series.DescriptionIt))
                series.DescriptionIt = detail.DescriptionIt;

            // ── Status ──
            if (request.OverwriteExisting || series.Status == SeriesStatus.Ongoing)
                series.Status = MapStatus(detail.Status);

            // ── Anno, Volumi, Capitoli ──
            series.PublicationYear = detail.Year;

            if (int.TryParse(detail.LastVolume, out var lastVol))
                series.TotalVolumes = lastVol;

            if (int.TryParse(detail.LastChapter, out var lastChap))
                series.TotalChapters = lastChap;

            // ── MangaDex ID ──
            series.MangaDexId = request.MangaDexId;

            // ── Cover ──
            if (!string.IsNullOrEmpty(detail.CoverUrl) &&
                (request.OverwriteExisting || string.IsNullOrEmpty(series.CoverImagePath)))
            {
                try
                {
                    var coverPath = await _imageStorage.SaveCoverAsync(
                        detail.CoverUrl, request.MangaDexId, ct);
                    series.CoverImagePath = coverPath;
                    series.CoverImageUrl = detail.CoverUrl;
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Cover non scaricabile, salvo solo URL.");
                    series.CoverImageUrl = detail.CoverUrl;
                }
            }

            // ── Autore ──
            if (!string.IsNullOrEmpty(detail.AuthorName) &&
                (request.OverwriteExisting || series.AuthorId == null))
            {
                var author = await GetOrCreateAuthorAsync(detail.AuthorName, ct);
                series.AuthorId = author.Id;
            }

            // ── Artista ──
            if (!string.IsNullOrEmpty(detail.ArtistName) &&
                (request.OverwriteExisting || series.ArtistId == null))
            {
                var artist = await GetOrCreateArtistAsync(detail.ArtistName, ct);
                series.ArtistId = artist.Id;
            }

            // ── Generi ──
            if (detail.Genres.Any())
                await SyncGenresAsync(series, detail.Genres, ct);

            series.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);

            _logger.LogInformation("Metadati serie {SeriesId} importati da MangaDex {MangaDexId}",
                request.SeriesId, request.MangaDexId);
        }

        // ─────────────────────────────────────────────
        // IMPORTA CAPITOLO COMPLETO
        // ─────────────────────────────────────────────
        public async Task<ImportChapterResponse> ImportChapterAsync(
            ImportChapterRequest request, CancellationToken ct = default)
        {
            // Verifica serie
            var series = await _db.Series.FindAsync(new object[] { request.SeriesId }, ct)
                ?? throw new InvalidOperationException($"Serie {request.SeriesId} non trovata.");

            // Controlla duplicato
            var existing = await _db.Chapters
                .FirstOrDefaultAsync(c =>
                    c.SeriesId == request.SeriesId &&
                    c.MangaDexChapterId == request.MangaDexChapterId, ct);

            if (existing != null)
                throw new InvalidOperationException(
                    $"Capitolo {request.MangaDexChapterId} già importato (Chapter ID: {existing.Id}).");

            // Recupera tutte le pagine
            var pages = await _mangaDex.GetChapterPagesAsync(
                request.MangaDexChapterId,
                maxPages: 0,
                useDataSaver: request.UseDataSaver,
                ct: ct);

            if (!pages.PreviewImageUrls.Any())
                throw new InvalidOperationException("Nessuna pagina trovata per questo capitolo.");

            // Parsing numero capitolo
            decimal chapterNumber = 0;
            if (decimal.TryParse(
                pages.ChapterNumber,
                System.Globalization.NumberStyles.Any,
                System.Globalization.CultureInfo.InvariantCulture,
                out var parsed))
            {
                chapterNumber = parsed;
            }

            // Crea Chapter
            var chapter = new Chapter
            {
                SeriesId = request.SeriesId,
                ChapterNumber = chapterNumber,
                ChapterTitle = pages.ChapterTitle,
                MangaDexChapterId = request.MangaDexChapterId,
                TotalPages = pages.TotalPages,
                Status = ChapterStatus.Uploaded,
                CreatedAt = DateTime.UtcNow
            };

            _db.Chapters.Add(chapter);
            await _db.SaveChangesAsync(ct); // genera chapter.Id

            // Scarica e salva ogni pagina come Panel
            var subfolder = $"chapters/{request.SeriesId}/{chapter.Id}";
            var panels = new List<Panel>();

            for (int i = 0; i < pages.PreviewImageUrls.Count; i++)
            {
                var imageUrl = pages.PreviewImageUrls[i];
                string? localPath = null;

                try
                {
                    var ext = Path.GetExtension(new Uri(imageUrl).AbsolutePath);
                    if (string.IsNullOrEmpty(ext)) ext = ".jpg";

                    localPath = await _imageStorage.SaveImageFromUrlAsync(
                        imageUrl,
                        subfolder,
                        $"page_{i + 1:D3}{ext}",
                        ct);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex,
                        "Pagina {Page} non scaricata, uso URL originale come fallback.", i + 1);
                    localPath = imageUrl;
                }

                panels.Add(new Panel
                {
                    ChapterId = chapter.Id,
                    PageNumber = i + 1,
                    OriginalImagePath = localPath,
                    UploadedAt = DateTime.UtcNow
                });
            }

            _db.Panels.AddRange(panels);
            await _db.SaveChangesAsync(ct);

            _logger.LogInformation(
                "Capitolo {ChapterNumber} importato: {Pages} pagine — SeriesId: {SeriesId}",
                chapterNumber, panels.Count, request.SeriesId);

            return new ImportChapterResponse
            {
                ChapterId = chapter.Id,
                ChapterNumber = chapterNumber,
                ChapterTitle = pages.ChapterTitle,
                TotalPagesImported = panels.Count,
                Message = $"Capitolo {chapterNumber} importato con successo."
            };
        }

        // ─────────────────────────────────────────────
        // METODI PRIVATI DI SUPPORTO
        // ─────────────────────────────────────────────

        private async Task<Author> GetOrCreateAuthorAsync(string name, CancellationToken ct)
        {
            var author = await _db.Authors
                .FirstOrDefaultAsync(a => a.Name == name, ct);

            if (author != null) return author;

            author = new Author { Name = name };
            _db.Authors.Add(author);
            await _db.SaveChangesAsync(ct);
            return author;
        }

        private async Task<Artist> GetOrCreateArtistAsync(string name, CancellationToken ct)
        {
            var artist = await _db.Artists
                .FirstOrDefaultAsync(a => a.Name == name, ct);

            if (artist != null) return artist;

            artist = new Artist { Name = name };
            _db.Artists.Add(artist);
            await _db.SaveChangesAsync(ct);
            return artist;
        }

        private async Task SyncGenresAsync(
            Series series, List<string> genreNames, CancellationToken ct)
        {
            // Svuota i generi attuali per risincronizzare
            series.Genres.Clear();

            foreach (var name in genreNames)
            {
                // Cerca case-insensitive
                var genre = await _db.Genres
                    .FirstOrDefaultAsync(g => g.Name.ToLower() == name.ToLower(), ct);

                // Se non esiste lo crea automaticamente
                if (genre == null)
                {
                    genre = new Genre { Name = name };
                    _db.Genres.Add(genre);
                    await _db.SaveChangesAsync(ct);
                }

                series.Genres.Add(genre);
            }
        }

        private static SeriesStatus MapStatus(string? mdStatus)
        {
            return mdStatus?.ToLower() switch
            {
                "completed" => SeriesStatus.Completed,
                "hiatus" => SeriesStatus.Hiatus,
                "cancelled" => SeriesStatus.Cancelled,
                _ => SeriesStatus.Ongoing
            };
        }
    }
}
