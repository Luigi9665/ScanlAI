using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Interfaces.Sources;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Sources;
using MangaScanlationStudio.Models.Enums;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class MangaFireController : ControllerBase
    {
        private readonly IMangaFireConnector _mangaFire;
        private readonly IConfiguration _config;
        private readonly ILogger<MangaFireController> _logger;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ISeriesService _seriesService;

        public MangaFireController(
            IMangaFireConnector mangaFire,
            IConfiguration config,
            ILogger<MangaFireController> logger,
            IHttpClientFactory httpClientFactory,
            ISeriesService seriesService)
        {
            _mangaFire         = mangaFire;
            _config            = config;
            _logger            = logger;
            _httpClientFactory = httpClientFactory;
            _seriesService     = seriesService;
        }

        // ─────────────────────────────────────────────────────────────
        // 1. SEARCH
        // GET /api/MangaFire/search?query=solo+leveling&limit=10&language=en
        // Cerca serie su MangaFire tramite il microservizio Python.
        // Ritorna: lista MangaFireSeriesDto con titolo, cover, generi, URL serie.
        // ─────────────────────────────────────────────────────────────
        [HttpGet("search")]
        public async Task<ActionResult<List<MangaFireSeriesDto>>> Search(
            [FromQuery] string query,
            [FromQuery] int limit = 10,
            [FromQuery] string language = "en",
            CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(query))
                return BadRequest(new { error = "Il campo query è obbligatorio." });

            try
            {
                var results = await _mangaFire.SearchSeriesAsync(query, limit, language, ct);
                return Ok(results);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore nella ricerca MangaFire per query: {Query}", query);
                return StatusCode(500, new { error = "Errore durante la ricerca su MangaFire." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 2. LISTA CAPITOLI
        // GET /api/MangaFire/chapters?series_url=https://mangafire.to/manga/...&language=en
        // Ritorna tutti i capitoli disponibili nella lingua richiesta.
        // ─────────────────────────────────────────────────────────────
        [HttpGet("chapters")]
        public async Task<ActionResult<List<MangaFireChapterDto>>> GetChapters(
            [FromQuery] string series_url,
            [FromQuery] string language = "en",
            CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(series_url))
                return BadRequest(new { error = "Il parametro series_url è obbligatorio." });

            try
            {
                var chapters = await _mangaFire.GetChapterListAsync(series_url, language, ct);
                return Ok(chapters);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore nel recupero capitoli MangaFire: {Url}", series_url);
                return StatusCode(500, new { error = "Errore durante il recupero dei capitoli." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 3. DOWNLOAD CAPITOLO
        // POST /api/MangaFire/chapter/download
        // Scarica tutti i panel del capitolo su disco tramite il microservizio Python.
        // Il path di destinazione viene costruito in automatico:
        //   {Storage:BasePath}/raws/{chapterId}/
        // Body: { "chapterUrl": "https://mangafire.to/read/...", "chapterId": "solo-leveling-ch1" }
        // Ritorna: MangaFireDownloadResultDto con lista panel scaricati e eventuali errori.
        // ─────────────────────────────────────────────────────────────
        [HttpPost("chapter/download")]
        public async Task<ActionResult<MangaFireDownloadResultDto>> DownloadChapter(
            [FromBody] MangaFireDownloadRequest request,
            CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(request.ChapterUrl))
                return BadRequest(new { error = "ChapterUrl è obbligatorio." });

            if (string.IsNullOrWhiteSpace(request.ChapterId))
                return BadRequest(new { error = "ChapterId è obbligatorio." });

            // Percorso di storage sul filesystem del server.
            // Python fa: save_dir = os.path.join(storage_path, chapter_id)
            // quindi passiamo solo basePath/raws — il chapter_id viene aggiunto da Python.
            var basePath = _config["Storage:BasePath"] ?? "wwwroot/uploads";
            var storagePath = Path.Combine(basePath, "raws");

            try
            {
                var result = await _mangaFire.DownloadChapterAsync(
                    request.ChapterUrl,
                    request.ChapterId,
                    storagePath,
                    ct);

                if (!result.Success)
                {
                    _logger.LogWarning(
                        "Download MangaFire parzialmente fallito per {ChapterId}: {Errors}",
                        request.ChapterId,
                        string.Join(", ", result.Errors));
                }

                return Ok(result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore download capitolo MangaFire: {ChapterId}", request.ChapterId);
                return StatusCode(500, new { error = "Errore durante il download del capitolo." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 4. CREA SERIE AUTOMATICAMENTE
        // POST /api/MangaFire/series/create
        // Scarica la cover da CoverUrl e crea la serie nel sistema locale.
        // Body: MangaFireImportSeriesRequest { Title, Status?, CoverUrl?, Description? }
        // Ritorna: 201 con SeriesIdResponse
        // ─────────────────────────────────────────────────────────────
        [HttpPost("series/create")]
        public async Task<IActionResult> CreateSeriesFromMangaFire(
            [FromBody] MangaFireImportSeriesRequest request)
        {
            if (string.IsNullOrWhiteSpace(request.Title))
                return BadRequest(new { error = "Il titolo è obbligatorio." });

            try
            {
                // Map status string → SeriesStatus enum
                var status = MapStatus(request.Status);

                // Download cover image if URL provided
                IFormFile? coverFormFile = null;
                if (!string.IsNullOrWhiteSpace(request.CoverUrl))
                {
                    try
                    {
                        var httpClient = _httpClientFactory.CreateClient();
                        var imageBytes = await httpClient.GetByteArrayAsync(request.CoverUrl);

                        var extension = Path.GetExtension(new Uri(request.CoverUrl).AbsolutePath).ToLowerInvariant();
                        if (string.IsNullOrEmpty(extension))
                            extension = ".jpg";

                        var contentType = extension == ".png" ? "image/png" : "image/jpeg";
                        var fileName = $"cover{extension}";

                        var stream = new MemoryStream(imageBytes);
                        coverFormFile = new FormFile(stream, 0, stream.Length, "CoverImage", fileName)
                        {
                            Headers     = new HeaderDictionary(),
                            ContentType = contentType
                        };
                    }
                    catch (Exception ex)
                    {
                        _logger.LogWarning(ex, "Impossibile scaricare la cover da {CoverUrl}", request.CoverUrl);
                        // Proceed without cover — not a fatal error
                    }
                }

                var createRequest = new CreateSeriesRequest
                {
                    Title       = request.Title,
                    Description = request.Description,
                    Status      = status,
                    CoverImage  = coverFormFile
                };

                var result = await _seriesService.CreateSeriesAsync(createRequest);
                return StatusCode(201, result);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore creazione serie da MangaFire: {Title}", request.Title);
                return BadRequest(new { error = ex.Message });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 5. LISTA CARTELLE RAWS
        // GET /api/MangaFire/raws
        // Ritorna l'elenco delle cartelle raws con il numero di file.
        // ─────────────────────────────────────────────────────────────
        [HttpGet("raws")]
        public IActionResult GetRawsFolders()
        {
            var basePath  = _config["Storage:BasePath"] ?? "wwwroot/uploads";
            var rawsPath  = Path.Combine(basePath, "raws");

            if (!Directory.Exists(rawsPath))
                return Ok(Array.Empty<RawsFolderDto>());

            try
            {
                var folders = Directory.GetDirectories(rawsPath)
                    .Select(dir => new RawsFolderDto
                    {
                        Name      = Path.GetFileName(dir),
                        FileCount = Directory.GetFiles(dir).Length
                    })
                    .OrderBy(f => f.Name)
                    .ToList();

                return Ok(folders);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore lettura cartelle raws da {RawsPath}", rawsPath);
                return StatusCode(500, new { error = "Errore durante la lettura delle cartelle raws." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 6. FILE DI UNA CARTELLA RAWS
        // GET /api/MangaFire/raws/{folderName}/files
        // Ritorna i nomi dei file immagine contenuti in una cartella raws.
        // ─────────────────────────────────────────────────────────────
        [HttpGet("raws/{folderName}/files")]
        public IActionResult GetRawsFolderFiles(string folderName)
        {
            var basePath   = _config["Storage:BasePath"] ?? "wwwroot/uploads";
            var folderPath = Path.Combine(basePath, "raws", folderName);

            if (!Directory.Exists(folderPath))
                return NotFound(new { error = $"Cartella '{folderName}' non trovata." });

            var imageExtensions = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                ".jpg", ".jpeg", ".png", ".webp"
            };

            try
            {
                var files = Directory.GetFiles(folderPath)
                    .Where(f => imageExtensions.Contains(Path.GetExtension(f)))
                    .OrderBy(f => Path.GetFileNameWithoutExtension(f), StringComparer.OrdinalIgnoreCase)
                    .ThenBy(f => f)
                    .Select(f => Path.GetFileName(f))
                    .ToList();

                return Ok(files);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore lettura file in cartella raws {FolderName}", folderName);
                return StatusCode(500, new { error = "Errore durante la lettura dei file." });
            }
        }

        // ─────────────────────────────────────────────────────────────
        // Helpers
        // ─────────────────────────────────────────────────────────────

        private static SeriesStatus MapStatus(string? status)
        {
            return status?.ToLowerInvariant() switch
            {
                "completed" or "finished" => SeriesStatus.Completed,
                "hiatus"                  => SeriesStatus.Hiatus,
                "cancelled" or "canceled" or "dropped" => SeriesStatus.Cancelled,
                _ => SeriesStatus.Ongoing
            };
        }
    }
}
