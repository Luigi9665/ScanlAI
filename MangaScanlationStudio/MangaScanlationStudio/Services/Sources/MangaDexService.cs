using MangaScanlationStudio.DTOs.MangaDex;
using MangaScanlationStudio.Interfaces.Sources;
using MangaScanlationStudio.Models.DTOs.Sources;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace MangaScanlationStudio.Services.Sources
{
    public class MangaDexService : IMangaDexService
    {
        private readonly HttpClient _http;
        private readonly ILogger<MangaDexService> _logger;

        private static readonly JsonSerializerOptions _jsonOptions = new()
        {
            PropertyNameCaseInsensitive = true,
            DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull
        };

        public MangaDexService(IHttpClientFactory httpClientFactory, ILogger<MangaDexService> logger)
        {
            _http = httpClientFactory.CreateClient("MangaDexClient");
            _logger = logger;
        }

        // ─────────────────────────────────────────────
        // SEARCH
        // ─────────────────────────────────────────────
        public async Task<List<MangaDexSeriesResultDto>> SearchSeriesAsync(
            string query, int limit = 10, int offset = 0, CancellationToken ct = default)
        {
            var url = $"/manga?title={Uri.EscapeDataString(query)}" +
                      $"&limit={limit}&offset={offset}" +
                      $"&includes[]=author&includes[]=artist&includes[]=cover_art" +
                      $"&contentRating[]=safe&contentRating[]=suggestive";

            var response = await _http.GetAsync(url, ct);
            response.EnsureSuccessStatusCode();

            var json = await response.Content.ReadAsStringAsync(ct);
            var result = JsonSerializer.Deserialize<MdCollectionResponse<MdManga>>(json, _jsonOptions);

            if (result?.Data == null) return new List<MangaDexSeriesResultDto>();

            return result.Data.Select(MapToSeriesResultDto).ToList();
        }

        // ─────────────────────────────────────────────
        // DETTAGLI SERIE
        // ─────────────────────────────────────────────
        public async Task<MangaDexSeriesResultDto?> GetSeriesDetailAsync(
            string mangaDexId, CancellationToken ct = default)
        {
            var url = $"/manga/{mangaDexId}?includes[]=author&includes[]=artist&includes[]=cover_art";

            var response = await _http.GetAsync(url, ct);
            if (!response.IsSuccessStatusCode) return null;

            var json = await response.Content.ReadAsStringAsync(ct);
            var result = JsonSerializer.Deserialize<MdSingleResponse<MdManga>>(json, _jsonOptions);

            if (result?.Data == null) return null;

            return MapToSeriesResultDto(result.Data);
        }

        // ─────────────────────────────────────────────
        // LISTA CAPITOLI
        // ─────────────────────────────────────────────
        public async Task<MangaDexChapterListDto> GetChaptersAsync(
    string mangaDexId, int limit = 100, int offset = 0, CancellationToken ct = default)
        {
            var url = $"/manga/{mangaDexId}/feed" +
                      $"?translatedLanguage[]=en" +
                      $"&order[chapter]=asc" +
                      $"&limit={limit}&offset={offset}" +
                      $"&includes[]=scanlation_group" +
                      $"&contentRating[]=safe&contentRating[]=suggestive";

            var response = await _http.GetAsync(url, ct);
            response.EnsureSuccessStatusCode();

            var json = await response.Content.ReadAsStringAsync(ct);
            var result = JsonSerializer.Deserialize<MdCollectionResponse<MdChapter>>(json, _jsonOptions);

            if (result?.Data == null)
                return new MangaDexChapterListDto { MangaDexSeriesId = mangaDexId };

            var chapters = result.Data.Select(c =>
            {
                var group = c.Relationships
                    .FirstOrDefault(r => r.Type == "scanlation_group")
                    ?.Attributes?.Name;

                return new MangaDexChapterDto
                {
                    MangaDexChapterId = c.Id,
                    Volume = c.Attributes.Volume,
                    ChapterNumber = c.Attributes.Chapter,
                    Title = c.Attributes.Title,
                    Pages = c.Attributes.Pages,
                    PublishedAt = c.Attributes.PublishAt,
                    ScanlationGroup = group,
                    // Segnaliamo se è importabile o no, ma NON filtriamo via
                    IsUnavailable = c.Attributes.IsUnavailable || c.Attributes.Pages == 0,
                    AlreadyImported = false
                };
            }).ToList();

            return new MangaDexChapterListDto
            {
                MangaDexSeriesId = mangaDexId,
                Total = result.Total,
                Chapters = chapters
            };
        }


        // ─────────────────────────────────────────────
        // PAGINE CAPITOLO (AT-HOME)
        // ─────────────────────────────────────────────
        public async Task<PreviewChapterResponse> GetChapterPagesAsync(
    string mangaDexChapterId, int maxPages = 0, bool useDataSaver = false, CancellationToken ct = default)
        {
            try
            {
                // Step 1: info capitolo
                var chapterUrl = $"/chapter/{mangaDexChapterId}";
                var chapterResp = await _http.GetAsync(chapterUrl, ct);

                if (!chapterResp.IsSuccessStatusCode)
                    return new PreviewChapterResponse
                    {
                        MangaDexChapterId = mangaDexChapterId,
                        PreviewImageUrls = new List<string>(),
                        TotalPages = 0
                    };

                var chapterJson = await chapterResp.Content.ReadAsStringAsync(ct);
                var chapterData = JsonSerializer.Deserialize<MdSingleResponse<MdChapter>>(chapterJson, _jsonOptions);

                // Controlla se il capitolo è unavailable
                if (chapterData?.Data?.Attributes?.IsUnavailable == true)
                    return new PreviewChapterResponse
                    {
                        MangaDexChapterId = mangaDexChapterId,
                        ChapterNumber = chapterData.Data.Attributes.Chapter,
                        ChapterTitle = chapterData.Data.Attributes.Title,
                        TotalPages = 0,
                        PreviewImageUrls = new List<string>()
                    };

                // Step 2: at-home server
                var atHomeUrl = $"/at-home/server/{mangaDexChapterId}";
                var atHomeResp = await _http.GetAsync(atHomeUrl, ct);

                if (!atHomeResp.IsSuccessStatusCode)
                    return new PreviewChapterResponse
                    {
                        MangaDexChapterId = mangaDexChapterId,
                        ChapterNumber = chapterData?.Data?.Attributes?.Chapter,
                        ChapterTitle = chapterData?.Data?.Attributes?.Title,
                        TotalPages = 0,
                        PreviewImageUrls = new List<string>()
                    };

                var atHomeJson = await atHomeResp.Content.ReadAsStringAsync(ct);
                var atHome = JsonSerializer.Deserialize<MdAtHomeResponse>(atHomeJson, _jsonOptions);

                if (atHome == null || !atHome.Chapter.Data.Any())
                    return new PreviewChapterResponse
                    {
                        MangaDexChapterId = mangaDexChapterId,
                        TotalPages = 0,
                        PreviewImageUrls = new List<string>()
                    };

                var fileNames = useDataSaver
                    ? atHome.Chapter.DataSaver
                    : atHome.Chapter.Data;

                var quality = useDataSaver ? "data-saver" : "data";

                var allUrls = fileNames
                    .Select(f => $"{atHome.BaseUrl}/{quality}/{atHome.Chapter.Hash}/{f}")
                    .ToList();

                var previewUrls = maxPages > 0
                    ? allUrls.Take(maxPages).ToList()
                    : allUrls;

                var attrs = chapterData?.Data?.Attributes;

                return new PreviewChapterResponse
                {
                    MangaDexChapterId = mangaDexChapterId,
                    ChapterNumber = attrs?.Chapter,
                    ChapterTitle = attrs?.Title,
                    TotalPages = atHome.Chapter.Data.Count,
                    PreviewImageUrls = previewUrls
                };
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore GetChapterPagesAsync per capitolo {Id}", mangaDexChapterId);
                throw;
            }
        }


        // ─────────────────────────────────────────────
        // MAPPER PRIVATO
        // ─────────────────────────────────────────────
        private static MangaDexSeriesResultDto MapToSeriesResultDto(MdManga manga)
        {
            var attrs = manga.Attributes;

            // Titolo inglese: cerca in altTitles con chiave "en"
            string titleEn = attrs.AltTitles
                .Where(d => d.ContainsKey("en"))
                .Select(d => d["en"])
                .FirstOrDefault()
                ?? attrs.Title.GetValueOrDefault("en")
                ?? attrs.Title.Values.FirstOrDefault()
                ?? "";

            // Titolo originale (prima chiave diversa da en)
            string? titleOriginal = attrs.Title
                .Where(kv => kv.Key != "en")
                .Select(kv => kv.Value)
                .FirstOrDefault();

            // Descrizione: prima IT, poi EN
            attrs.Description.TryGetValue("it", out var descIt);
            attrs.Description.TryGetValue("en", out var descEn);

            // Author
            var authorRel = manga.Relationships
                .FirstOrDefault(r => r.Type == "author");
            var authorName = authorRel?.Attributes?.Name;

            // Artist
            var artistRel = manga.Relationships
                .FirstOrDefault(r => r.Type == "artist");
            var artistName = artistRel?.Attributes?.Name;

            // Cover
            var coverRel = manga.Relationships
                .FirstOrDefault(r => r.Type == "cover_art");
            var coverFileName = coverRel?.Attributes?.FileName;
            var coverUrl = coverFileName != null
                ? $"https://uploads.mangadex.org/covers/{manga.Id}/{coverFileName}"
                : null;

            // Generi (solo group == "genre")
            var genres = attrs.Tags
                .Where(t => t.Attributes.Group == "genre" || t.Attributes.Group == "theme")
                .Select(t => t.Attributes.Name.GetValueOrDefault("en") ?? "")
                .Where(n => !string.IsNullOrEmpty(n))
                .ToList();

            return new MangaDexSeriesResultDto
            {
                MangaDexId = manga.Id,
                TitleEn = titleEn,
                TitleOriginal = titleOriginal,
                DescriptionEn = descEn,
                DescriptionIt = descIt,
                CoverUrl = coverUrl,
                Status = attrs.Status,
                Year = attrs.Year,
                AuthorName = authorName,
                ArtistName = artistName,
                Genres = genres,
                LastChapter = attrs.LastChapter,
                LastVolume = attrs.LastVolume
            };
        }
    }
}




