using MangaScanlationStudio.Interfaces.Sources;
using MangaScanlationStudio.Models.DTOs.Sources;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using MangaScanlationStudio.Models.Entity;
using System;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class MangaDexController : ControllerBase
    {
        private readonly IMangaDexService _mangaDex;
        private readonly ISeriesImportService _importService;
        private readonly ApplicationDbContext _db;
        private readonly ILogger<MangaDexController> _logger;

        public MangaDexController(
            IMangaDexService mangaDex,
            ISeriesImportService importService,
            ApplicationDbContext db,
            ILogger<MangaDexController> logger)
        {
            _mangaDex = mangaDex;
            _importService = importService;
            _db = db;
            _logger = logger;
        }

        // ─────────────────────────────────────────────────────────────
        // 1. SEARCH
        // GET /api/admin/mangadex/search?query=solo+leveling&limit=10&offset=0
        // Cerca serie su MangaDex per titolo.
        // Ritorna: lista MangaDexSeriesResultDto con titolo EN, descrizione IT/EN,
        //          cover URL, generi, autore, artista, status, anno.
        // ─────────────────────────────────────────────────────────────
        [HttpGet("search")]
        public async Task<ActionResult<List<MangaDexSeriesResultDto>>> Search(
            [FromQuery] string query,
            [FromQuery] int limit = 10,
            [FromQuery] int offset = 0,
            CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(query))
                return BadRequest(new { error = "Il campo query è obbligatorio." });

            try
            {
                var results = await _mangaDex.SearchSeriesAsync(query, limit, offset, ct);
                return Ok(results);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore nella ricerca MangaDex per query: {Query}", query);
                return StatusCode(500, new { error = "Errore durante la ricerca su MangaDex." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 2. DETTAGLIO SERIE
        // GET /api/admin/mangadex/series/{mangaDexId}
        // Ritorna i dettagli completi di una serie da MangaDex
        // senza salvarla nel DB. Utile per mostrare l'anteprima
        // prima di decidere se importare.
        // ─────────────────────────────────────────────────────────────
        [HttpGet("series/{mangaDexId}")]
        public async Task<ActionResult<MangaDexSeriesResultDto>> GetSeriesDetail(
            string mangaDexId,
            CancellationToken ct)
        {
            try
            {
                var detail = await _mangaDex.GetSeriesDetailAsync(mangaDexId, ct);
                if (detail == null)
                    return NotFound(new { error = $"Serie {mangaDexId} non trovata su MangaDex." });

                return Ok(detail);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore nel dettaglio serie MangaDex: {Id}", mangaDexId);
                return StatusCode(500, new { error = "Errore durante il recupero dei dettagli." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 3. LISTA CAPITOLI
        // GET /api/admin/mangadex/series/{mangaDexId}/chapters?limit=100&offset=0
        // Ritorna tutti i capitoli in inglese disponibili su MangaDex.
        // Per ogni capitolo indica anche AlreadyImported = true/false
        // confrontando con i capitoli già presenti nel nostro DB.
        // Filtra automaticamente capitoli locked (IsUnavailable=true o Pages=0).
        // ─────────────────────────────────────────────────────────────
        [HttpGet("series/{mangaDexId}/chapters")]
        public async Task<ActionResult<MangaDexChapterListDto>> GetChapters(
            string mangaDexId,
            [FromQuery] int limit = 100,
            [FromQuery] int offset = 0,
            CancellationToken ct = default)
        {
            try
            {
                var result = await _mangaDex.GetChaptersAsync(mangaDexId, limit, offset, ct);

                // Recupera i MangaDexChapterId già importati nel DB per questa serie
                var importedIds = await _db.Chapters
                    .Where(c =>
                        c.Series.MangaDexId == mangaDexId &&
                        c.MangaDexChapterId != null)
                    .Select(c => c.MangaDexChapterId!)
                    .ToListAsync(ct);

                // Marca quelli già importati
                foreach (var ch in result.Chapters)
                    ch.AlreadyImported = importedIds.Contains(ch.MangaDexChapterId);

                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore nel recupero capitoli per serie: {Id}", mangaDexId);
                return StatusCode(500, new { error = "Errore durante il recupero dei capitoli." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 4. PREVIEW CAPITOLO
        // POST /api/admin/mangadex/chapters/preview
        // Ritorna le prime N immagini di un capitolo senza salvare nulla.
        // Usato dal frontend per mostrare l'anteprima prima dell'import.
        // Body: { "mangaDexChapterId": "uuid", "maxPages": 5, "useDataSaver": false }
        // ─────────────────────────────────────────────────────────────
        [HttpPost("chapters/preview")]
        public async Task<ActionResult<PreviewChapterResponse>> PreviewChapter(
            [FromBody] PreviewChapterRequest request,
            CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request.MangaDexChapterId))
                return BadRequest(new { error = "MangaDexChapterId è obbligatorio." });

            try
            {
                var preview = await _mangaDex.GetChapterPagesAsync(
                    request.MangaDexChapterId,
                    request.MaxPages,
                    request.UseDataSaver,
                    ct);

                return Ok(preview);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore preview capitolo: {Id}", request.MangaDexChapterId);
                return StatusCode(500, new { error = "Errore durante il recupero della preview." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 5. COLLEGA SERIE AL MANGADEX ID
        // POST /api/admin/mangadex/link
        // Collega una serie già esistente nel nostro DB a un ID MangaDex.
        // Non importa nulla, salva solo il MangaDexId sulla serie.
        // Necessario come primo passo prima di ImportMetadata o GetChapters.
        // Body: { "seriesId": 1, "mangaDexId": "uuid" }
        // ─────────────────────────────────────────────────────────────
        [HttpPost("link")]
        public async Task<IActionResult> LinkSeries(
            [FromBody] LinkSeriesToMangaDexRequest request,
            CancellationToken ct)
        {
            if (request.SeriesId <= 0)
                return BadRequest(new { error = "SeriesId non valido." });

            if (string.IsNullOrWhiteSpace(request.MangaDexId))
                return BadRequest(new { error = "MangaDexId è obbligatorio." });

            try
            {
                await _importService.LinkSeriesAsync(request, ct);
                return Ok(new
                {
                    message = $"Serie {request.SeriesId} collegata a MangaDex {request.MangaDexId}."
                });
            }
            catch (InvalidOperationException ex)
            {
                return NotFound(new { error = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore nel collegamento serie.");
                return StatusCode(500, new { error = "Errore durante il collegamento." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 6. IMPORTA METADATI SERIE
        // POST /api/admin/mangadex/import/metadata
        // Importa (o aggiorna) tutti i metadati di una serie da MangaDex:
        // titolo EN, titolo originale, descrizione IT (se esiste) o EN,
        // cover (scaricata in locale), autore, artista, generi.
        // Autore/Artista/Generi vengono creati automaticamente se non esistono.
        // Body: { "seriesId": 1, "mangaDexId": "uuid", "overwriteExisting": false }
        // ─────────────────────────────────────────────────────────────
        [HttpPost("import/metadata")]
        public async Task<IActionResult> ImportMetadata(
            [FromBody] ImportSeriesMetadataRequest request,
            CancellationToken ct)
        {
            if (request.SeriesId <= 0)
                return BadRequest(new { error = "SeriesId non valido." });

            if (string.IsNullOrWhiteSpace(request.MangaDexId))
                return BadRequest(new { error = "MangaDexId è obbligatorio." });

            try
            {
                await _importService.ImportSeriesMetadataAsync(request, ct);
                return Ok(new { message = "Metadati importati con successo." });
            }
            catch (InvalidOperationException ex)
            {
                return NotFound(new { error = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore importazione metadati serie {SeriesId}.", request.SeriesId);
                return StatusCode(500, new { error = "Errore interno durante l'importazione dei metadati." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 7. IMPORTA CAPITOLO COMPLETO
        // POST /api/admin/mangadex/import/chapter
        // Scarica tutte le pagine del capitolo da MangaDex,
        // le salva in wwwroot/uploads/chapters/{seriesId}/{chapterId}/
        // e crea Chapter + Panels nel DB con Status = Uploaded.
        // Da qui il workflow OCR/cleaner può partire automaticamente.
        // Ritorna 409 Conflict se il capitolo è già stato importato.
        // Body: { "seriesId": 1, "mangaDexChapterId": "uuid", "useDataSaver": false }
        // ─────────────────────────────────────────────────────────────
        [HttpPost("import/chapter")]
        public async Task<ActionResult<ImportChapterResponse>> ImportChapter(
            [FromBody] ImportChapterRequest request,
            CancellationToken ct)
        {
            if (request.SeriesId <= 0)
                return BadRequest(new { error = "SeriesId non valido." });

            if (string.IsNullOrWhiteSpace(request.MangaDexChapterId))
                return BadRequest(new { error = "MangaDexChapterId è obbligatorio." });

            try
            {
                var result = await _importService.ImportChapterAsync(request, ct);
                return Ok(result);
            }
            catch (InvalidOperationException ex)
            {
                // Capitolo già importato o serie non trovata
                return Conflict(new { error = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore importazione capitolo {ChapterId}.",
                    request.MangaDexChapterId);
                return StatusCode(500, new { error = "Errore interno durante l'importazione del capitolo." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 8. VERIFICA SERIE GIÀ COLLEGATA
        // GET /api/admin/mangadex/linked/{seriesId}
        // Controlla se una serie del nostro DB ha già un MangaDexId collegato.
        // Utile per il frontend per sapere se mostrare "Collega" o "Già collegata".
        // ─────────────────────────────────────────────────────────────
        [HttpGet("linked/{seriesId:int}")]
        public async Task<IActionResult> GetLinkedInfo(
            int seriesId,
            CancellationToken ct)
        {
            var series = await _db.Series
                .Where(s => s.Id == seriesId && !s.IsDeleted)
                .Select(s => new
                {
                    s.Id,
                    s.Title,
                    s.MangaDexId,
                    s.CoverImagePath,
                    s.CoverImageUrl,
                    s.PublicationYear,
                    s.TotalChapters,
                    s.TotalVolumes,
                    IsLinked = s.MangaDexId != null
                })
                .FirstOrDefaultAsync(ct);

            if (series == null)
                return NotFound(new { error = $"Serie {seriesId} non trovata." });

            return Ok(series);
        }

        // ─────────────────────────────────────────────────────────────
        // 9. LISTA SERIE DEL DB CON INFO MANGADEX
        // GET /api/admin/mangadex/db-series
        // ─────────────────────────────────────────────────────────────
        [HttpGet("db-series")]
        public async Task<IActionResult> GetDbSeries(CancellationToken ct)
        {
            var series = await _db.Series
                .Where(s => !s.IsDeleted)
                .Select(s => new
                {
                    s.Id,
                    s.Title,
                    s.OriginalTitle,
                    s.MangaDexId,
                    s.CoverImagePath,
                    s.CoverImageUrl,
                    s.Status,
                    s.PublicationYear,
                    s.TotalChapters,
                    s.TotalVolumes,
                    s.UpdatedAt,
                    IsLinked = s.MangaDexId != null,
                    ChaptersImported = s.Chapters.Count(c => !c.IsDeleted)
                })
                .OrderBy(s => s.Title)
                .ToListAsync(ct);

            return Ok(series);
        }

        // ─────────────────────────────────────────────────────────────
        // 10. IMPORTA SERIE COMPLETA (METADATA + TUTTI I CAPITOLI)
        // POST /api/admin/mangadex/import/full
        // Esegue in sequenza:
        //   1. ImportSeriesMetadataAsync (titolo, cover, autore, generi)
        //   2. GetChaptersAsync (lista capitoli)
        //   3. ImportChapterAsync per ogni capitolo non ancora importato
        // Utile per importare un'opera completa in un solo colpo.
        // Body: { "seriesId": 1, "mangaDexId": "uuid", "overwriteExisting": false, "useDataSaver": false }
        // ─────────────────────────────────────────────────────────────
        [HttpPost("import/full")]
        public async Task<IActionResult> ImportFull(
            [FromBody] ImportFullRequest request,
            CancellationToken ct)
        {
            if (request.SeriesId <= 0)
                return BadRequest(new { error = "SeriesId non valido." });

            if (string.IsNullOrWhiteSpace(request.MangaDexId))
                return BadRequest(new { error = "MangaDexId è obbligatorio." });

            try
            {
                var log = new List<string>();

                // Step 1: collega e importa metadati
                await _importService.LinkSeriesAsync(
                    new LinkSeriesToMangaDexRequest
                    {
                        SeriesId = request.SeriesId,
                        MangaDexId = request.MangaDexId
                    }, ct);

                await _importService.ImportSeriesMetadataAsync(
                    new ImportSeriesMetadataRequest
                    {
                        SeriesId = request.SeriesId,
                        MangaDexId = request.MangaDexId,
                        OverwriteExisting = request.OverwriteExisting
                    }, ct);

                log.Add("Metadati serie importati.");

                // Step 2: lista capitoli
                var chaptersResult = await _mangaDex.GetChaptersAsync(
                    request.MangaDexId, limit: 500, offset: 0, ct);

                // Recupera già importati
                var importedIds = await _db.Chapters
                    .Where(c =>
                        c.Series.MangaDexId == request.MangaDexId &&
                        c.MangaDexChapterId != null)
                    .Select(c => c.MangaDexChapterId!)
                    .ToListAsync(ct);

                var toImport = chaptersResult.Chapters
                    .Where(c => !importedIds.Contains(c.MangaDexChapterId))
                    .ToList();

                log.Add($"Capitoli trovati: {chaptersResult.Total}. Da importare: {toImport.Count}.");

                // Step 3: importa ogni capitolo
                int imported = 0;
                int skipped = 0;
                int failed = 0;

                foreach (var ch in toImport)
                {
                    try
                    {
                        await _importService.ImportChapterAsync(
                            new ImportChapterRequest
                            {
                                SeriesId = request.SeriesId,
                                MangaDexChapterId = ch.MangaDexChapterId,
                                UseDataSaver = request.UseDataSaver
                            }, ct);

                        imported++;
                        log.Add($"Capitolo {ch.ChapterNumber} importato.");
                    }
                    catch (InvalidOperationException ex)
                    {
                        skipped++;
                        log.Add($"Capitolo {ch.ChapterNumber} saltato: {ex.Message}");
                    }
                    catch (Exception ex)
                    {
                        failed++;
                        _logger.LogError(ex,
                            "Errore importazione capitolo {ChapterId}.", ch.MangaDexChapterId);
                        log.Add($"Capitolo {ch.ChapterNumber} fallito: {ex.Message}");
                    }

                    // Piccolo delay per rispettare rate limit MangaDex (5 req/sec)
                    await Task.Delay(250, ct);
                }

                return Ok(new
                {
                    message = "Import completo terminato.",
                    imported,
                    skipped,
                    failed,
                    log
                });
            }
            catch (InvalidOperationException ex)
            {
                return NotFound(new { error = ex.Message });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore import completo serie {SeriesId}.", request.SeriesId);
                return StatusCode(500, new { error = "Errore interno durante l'import completo." });
            }
        }
    }


}
