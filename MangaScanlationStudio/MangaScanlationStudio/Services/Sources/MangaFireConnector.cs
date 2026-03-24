using MangaScanlationStudio.Interfaces.Sources;
using MangaScanlationStudio.Models.DTOs.Sources;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace MangaScanlationStudio.Services.Sources
{
    public class MangaFireConnector : IMangaFireConnector
    {
        private readonly HttpClient _http;
        private readonly ILogger<MangaFireConnector> _logger;

        // Il microservizio Python restituisce snake_case
        private static readonly JsonSerializerOptions _jsonOptions = new()
        {
            PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
            PropertyNameCaseInsensitive = true,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
        };

        public MangaFireConnector(IHttpClientFactory httpClientFactory, ILogger<MangaFireConnector> logger)
        {
            _http = httpClientFactory.CreateClient("MangaFireService");
            _logger = logger;
        }

        // ─────────────────────────────────────────────────────────────
        // SEARCH — GET /api/mangafire/search?query=...&limit=...&language=...
        // ─────────────────────────────────────────────────────────────
        public async Task<List<MangaFireSeriesDto>> SearchSeriesAsync(
            string query, int limit = 10, string language = "en", CancellationToken ct = default)
        {
            var url = $"/api/mangafire/search?query={Uri.EscapeDataString(query)}&limit={limit}&language={language}";

            _logger.LogInformation("MangaFire search: {Query}", query);

            var response = await _http.GetAsync(url, ct);
            response.EnsureSuccessStatusCode();

            var json = await response.Content.ReadAsStringAsync(ct);
            var results = JsonSerializer.Deserialize<List<MangaFireSeriesDto>>(json, _jsonOptions);

            return results ?? [];
        }

        // ─────────────────────────────────────────────────────────────
        // CHAPTERS — GET /api/mangafire/chapters?series_url=...&language=...
        // ─────────────────────────────────────────────────────────────
        public async Task<List<MangaFireChapterDto>> GetChapterListAsync(
            string seriesUrl, string language = "en", CancellationToken ct = default)
        {
            var url = $"/api/mangafire/chapters?series_url={Uri.EscapeDataString(seriesUrl)}&language={language}";

            _logger.LogInformation("MangaFire chapters: {SeriesUrl}", seriesUrl);

            var response = await _http.GetAsync(url, ct);
            response.EnsureSuccessStatusCode();

            var json = await response.Content.ReadAsStringAsync(ct);
            var results = JsonSerializer.Deserialize<List<MangaFireChapterDto>>(json, _jsonOptions);

            return results ?? [];
        }

        // ─────────────────────────────────────────────────────────────
        // DOWNLOAD — POST /api/download
        // ─────────────────────────────────────────────────────────────
        public async Task<MangaFireDownloadResultDto> DownloadChapterAsync(
            string chapterUrl, string chapterId, string storagePath, CancellationToken ct = default)
        {
            var payload = new
            {
                chapter_url = chapterUrl,
                chapter_id = chapterId,
                storage_path = storagePath
            };

            var body = new StringContent(
                JsonSerializer.Serialize(payload),
                Encoding.UTF8,
                "application/json");

            _logger.LogInformation("MangaFire download: {ChapterId}", chapterId);

            var response = await _http.PostAsync("/api/mangafire/chapter/download", body, ct);
            response.EnsureSuccessStatusCode();

            var json = await response.Content.ReadAsStringAsync(ct);
            var result = JsonSerializer.Deserialize<MangaFireDownloadResultDto>(json, _jsonOptions);

            return result ?? new MangaFireDownloadResultDto
            {
                Success = false,
                ChapterId = chapterId,
                Errors = ["Risposta vuota dal microservizio."]
            };
        }
    }
}
