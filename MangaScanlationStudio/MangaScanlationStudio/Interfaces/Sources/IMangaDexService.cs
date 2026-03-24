using MangaScanlationStudio.Models.DTOs.Sources;

namespace MangaScanlationStudio.Interfaces.Sources
{
    public interface IMangaDexService
    {
        // Ricerca serie su MangaDex
        Task<List<MangaDexSeriesResultDto>> SearchSeriesAsync(
            string query,
            int limit = 10,
            int offset = 0,
            CancellationToken ct = default);

        // Dettagli singola serie (by MangaDex UUID)
        Task<MangaDexSeriesResultDto?> GetSeriesDetailAsync(
            string mangaDexId,
            CancellationToken ct = default);

        // Lista capitoli in inglese di una serie
        Task<MangaDexChapterListDto> GetChaptersAsync(
            string mangaDexId,
            int limit = 100,
            int offset = 0,
            CancellationToken ct = default);

        // URL immagini di un capitolo
        Task<PreviewChapterResponse> GetChapterPagesAsync(
            string mangaDexChapterId,
            int maxPages = 0,     // 0 = tutte
            bool useDataSaver = false,
            CancellationToken ct = default);
    }
}
