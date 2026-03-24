using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Models.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using static Microsoft.EntityFrameworkCore.DbLoggerCategory;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class ChaptersController : ControllerBase
    {
        private readonly IChapterService _chapterService;
        private readonly ILogger<ChaptersController> _logger;
        private readonly IConfiguration _config;

        public ChaptersController(
            IChapterService chapterService,
            ILogger<ChaptersController> logger,
            IConfiguration config)
        {
            _chapterService = chapterService;
            _logger         = logger;
            _config         = config;
        }

        // --------------------------------------------------------------------
        // UPLOAD (RESTRICTED)
        // --------------------------------------------------------------------
        /// <summary>
        /// Carica un nuovo capitolo con le relative immagini RAW.
        ///
        /// Sicurezza:
        /// - Solo Admin o Editor possono caricare i capitoli.
        ///
        /// Rotta:
        /// - POST /api/chapters/upload
        /// </summary>
        [HttpPost("upload")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        [RequestSizeLimit(100_000_000)] // 100 MB
        [ProducesResponseType(typeof(ChapterResponse), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> UploadChapter([FromForm] CreateChapterRequest request)
        {
            try
            {
                if (request.RawImages == null || !request.RawImages.Any())
                {
                    return BadRequest("Nessuna immagine fornita.");
                }

                _logger.LogInformation("Inizio upload capitolo {ChapterNumber} per la serie {SeriesId}.", request.ChapterNumber, request.SeriesId);

                var response = await _chapterService.CreateChapterWithRawsAsync(request);

                // Restituiamo 201 Created puntando idealmente alla rotta GetChapter
                return CreatedAtAction(nameof(GetChapter), new { id = response.Id }, response);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore durante l'upload del capitolo.");
                return BadRequest(new { message = ex.Message });
            }
        }

        // --------------------------------------------------------------------
        // UPLOAD FROM RAWS FOLDER
        // --------------------------------------------------------------------
        /// <summary>
        /// Crea un capitolo leggendo le immagini da una cartella raws già presente sul server.
        ///
        /// Sicurezza:
        /// - Solo Admin o Editor.
        ///
        /// Rotta:
        /// - POST /api/chapters/upload-from-raws
        /// </summary>
        [HttpPost("upload-from-raws")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        [ProducesResponseType(typeof(ChapterResponse), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status401Unauthorized)]
        [ProducesResponseType(StatusCodes.Status403Forbidden)]
        public async Task<IActionResult> UploadFromRaws([FromBody] UploadFromRawsRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.RawsFolderName))
                return BadRequest(new { message = "RawsFolderName è obbligatorio." });

            var basePath   = _config["Storage:BasePath"] ?? "wwwroot/uploads";
            var folderPath = Path.Combine(basePath, "raws", request.RawsFolderName);

            if (!Directory.Exists(folderPath))
                return BadRequest(new { message = $"La cartella '{request.RawsFolderName}' non esiste nel percorso raws." });

            var imageExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                ".jpg", ".jpeg", ".png", ".webp"
            };

            // LOG DI DIAGNOSTICA — visibile in `docker compose logs backend`
            _logger.LogInformation(
                "upload-from-raws: cartella='{Folder}', IncludeFiles={Count} ({Files})",
                request.RawsFolderName,
                request.IncludeFiles?.Count ?? -1,   // -1 = null (carica tutto)
                request.IncludeFiles == null ? "null" : string.Join(", ", request.IncludeFiles));

            var includeSet = request.IncludeFiles is { Count: > 0 }
                ? new HashSet<string>(request.IncludeFiles, StringComparer.OrdinalIgnoreCase)
                : null;

            var imageFiles = Directory.GetFiles(folderPath)
                .Where(f => imageExtensions.Contains(Path.GetExtension(f)))
                .Where(f => includeSet == null || includeSet.Contains(Path.GetFileName(f)))
                .OrderBy(f => Path.GetFileNameWithoutExtension(f),
                         StringComparer.OrdinalIgnoreCase)
                .ThenBy(f => f)
                .ToList();

            if (imageFiles.Count == 0)
                return BadRequest(new { message = "Nessuna immagine trovata nella cartella specificata." });

            var streams   = new List<FileStream>();
            var formFiles = new List<IFormFile>();

            try
            {
                foreach (var filePath in imageFiles)
                {
                    var extension   = Path.GetExtension(filePath).ToLowerInvariant();
                    var contentType = extension == ".png" ? "image/png" : "image/jpeg";
                    var fileName    = Path.GetFileName(filePath);

                    var stream = new FileStream(filePath, FileMode.Open, FileAccess.Read, FileShare.Read);
                    streams.Add(stream);

                    var formFile = new FormFile(stream, 0, stream.Length, "RawImages", fileName)
                    {
                        Headers     = new HeaderDictionary(),
                        ContentType = contentType
                    };
                    formFiles.Add(formFile);
                }

                var createRequest = new CreateChapterRequest
                {
                    SeriesId      = request.SeriesId,
                    ChapterNumber = request.ChapterNumber,
                    RawImages     = formFiles
                };

                _logger.LogInformation(
                    "Upload da raws: capitolo {ChapterNumber}, serie {SeriesId}, cartella '{Folder}', {Count} immagini. File: {Files}",
                    request.ChapterNumber, request.SeriesId, request.RawsFolderName, formFiles.Count,
                    string.Join(", ", imageFiles.Select(f => Path.GetFileName(f))));

                var response = await _chapterService.CreateChapterWithRawsAsync(createRequest);
                return StatusCode(201, response);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore upload-from-raws capitolo {ChapterNumber} serie {SeriesId}",
                    request.ChapterNumber, request.SeriesId);
                return BadRequest(new { message = ex.Message });
            }
            finally
            {
                foreach (var stream in streams)
                {
                    try { stream.Dispose(); } catch { /* ignore */ }
                }
            }
        }

        // --------------------------------------------------------------------
        // GET (PUBLIC)
        // --------------------------------------------------------------------
        /// <summary>
        /// Ottiene i dettagli di un capitolo e la lista dei suoi pannelli.
        ///
        /// Sicurezza:
        /// - Pubblico (AllowAnonymous) perché gli utenti devono poter leggere.
        ///
        /// Rotta:
        /// - GET /api/chapters/{id}
        /// </summary>
        [HttpGet("{id:int}")]
        [AllowAnonymous]
        [ProducesResponseType(typeof(ChapterResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetChapter(int id)
        {
            try
            {
                var response = await _chapterService.GetChapterByIdAsync(id);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        // GET: api/Chapter/1/textblocks
        [HttpGet("{chapterId}/textblocks")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> GetTextBlocks(int chapterId)
        {
            try
            {
                var data = await _chapterService.GetChapterTextBlocksAsync(chapterId);

                if (data == null)
                    return NotFound("Nessun dato trovato per questo capitolo.");

                return Ok(data);
            }
            catch (Exception ex)
            {
                return StatusCode(500, $"Errore interno: {ex.Message}");
            }
        }

        [HttpDelete("{chapterId}/textblocks")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> ResetTextBlocks(int chapterId)
        {
            await _chapterService.ResetChapterTextBlocksAsync(chapterId);
            return Ok("Dati OCR resettati con successo. Capitolo e immagini sono intatti.");
        }


        [HttpGet]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> GetEditorChapters(
           [FromQuery] int page = 1,
           [FromQuery] int pageSize = 10,
           [FromQuery] ChapterStatus? status = null)
        {
            try
            {
                var result = await _chapterService.GetEditorDashboardChaptersAsync(page, pageSize, status);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore interno: {ex.Message}" });
            }
        }


        // PATCH /api/Chapters/{chapterId}/textblocks
        // Fase 1: corregge i testi OCR
        [HttpPatch("{chapterId}/textblocks")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateTextBlocks(
            int chapterId,
            [FromBody] List<UpdateTextBlockRequest> updates)
        {
            if (updates == null || updates.Count == 0)
                return BadRequest(new { message = "Nessun blocco di testo da aggiornare." });

            try
            {
                await _chapterService.UpdateTextBlocksOriginalTextAsync(updates);
                return NoContent();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore aggiornamento textblocks capitolo {ChapterId}", chapterId);
                return StatusCode(500, new { message = ex.Message });
            }
        }

        // PATCH /api/Chapters/{chapterId}/watermarks
        // Fase 2: salva revisione manuale dei watermark
        [HttpPatch("{chapterId}/watermarks")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateWatermarks(
            int chapterId,
            [FromBody] List<UpdatePanelWatermarkRequest> updates)
        {
            if (updates == null || updates.Count == 0)
                return BadRequest(new { message = "Nessun panel da aggiornare." });

            try
            {
                await _chapterService.UpdatePanelWatermarksAsync(updates);
                return NoContent();
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore aggiornamento watermarks capitolo {ChapterId}", chapterId);
                return StatusCode(500, new { message = ex.Message });
            }
        }

        [HttpPatch("{id}/credits")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateCredits(int chapterId, [FromBody] List<UpdatePanelCreditsRequest> request)
        {
            if (request == null || request.Count == 0)
                return BadRequest(new { message = "Nessun panel da aggiornare." });

            try
            {
                await _chapterService.UpdatePanelCreditsAsync(request);
                return Ok(new { message = "Credits aggiornati." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore aggiornamento credits capitolo {ChapterId}", chapterId);
                return StatusCode(500, new { message = ex.Message });
            }


        }


        // POST /api/Chapters/{chapterId}/complete-revision
        // Completa la revisione e avanza lo stato
        [HttpPost("{chapterId}/complete-revision")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> CompleteRevision(int chapterId)
        {
            try
            {
                await _chapterService.CompleteRevisionAsync(chapterId);
                return Ok(new { message = "Revisione completata. Capitolo pronto per il typeset." });
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore completamento revisione capitolo {ChapterId}", chapterId);
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPost("{chapterId}/force-unlock")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> ForceUnlockChapter(int chapterId)
        {
            try
            {
                var unlocked = await _chapterService.ForceUnlockChapterAsync(chapterId);

                if (!unlocked)
                {
                    return BadRequest(new { message = "Il capitolo non è in uno stato bloccante." });
                }

                return Ok(new { message = "Stato del capitolo sbloccato con successo." });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                // Loggare l'eccezione se hai un ILogger
                return StatusCode(500, new { message = "Errore interno durante lo sblocco del capitolo." });
            }
        }


        // PATCH: api/chapters/{id}/status
        [HttpPatch("{id}/status")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> RevertChapterStatus(int id, [FromBody] UpdateChapterStatusRequest request)
        {
            try
            {
                var updatedChapter = await _chapterService.RevertChapterStatusAsync(id, request.NewStatus);
                if (updatedChapter == null) return NotFound(new { message = "Capitolo non trovato." });

                return Ok(updatedChapter);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Errore durante l'aggiornamento dello stato.", error = ex.Message });
            }
        }

        // DELETE: api/chapters/{id}
        [HttpDelete("{id}")]
        [Authorize(Roles = StringConstants.AdminRole)] // Solo Admin può fare Hard Delete
        public async Task<IActionResult> DeleteChapter(int id)
        {
            try
            {
                var success = await _chapterService.DeleteChapterAsync(id);
                if (!success) return NotFound(new { message = "Capitolo non trovato." });

                return NoContent(); // 204
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Errore durante l'eliminazione del capitolo.", error = ex.Message });
            }
        }




    }
}
