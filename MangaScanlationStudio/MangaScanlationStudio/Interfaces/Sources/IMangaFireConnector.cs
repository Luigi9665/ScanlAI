using MangaScanlationStudio.Models.DTOs.Sources;

namespace MangaScanlationStudio.Interfaces.Sources
{
    public interface IMangaFireConnector
    {
        // Cerca serie su MangaFire per titolo
        Task<List<MangaFireSeriesDto>> SearchSeriesAsync(
            string query,
            int limit = 10,
            string language = "en",
            CancellationToken ct = default);

        // Lista capitoli di una serie dato il suo URL su MangaFire
        Task<List<MangaFireChapterDto>> GetChapterListAsync(
            string seriesUrl,
            string language = "en",
            CancellationToken ct = default);

        // Scarica tutti i panel di un capitolo su disco
        Task<MangaFireDownloadResultDto> DownloadChapterAsync(
            string chapterUrl,
            string chapterId,
            string storagePath,
            CancellationToken ct = default);
    }
}
