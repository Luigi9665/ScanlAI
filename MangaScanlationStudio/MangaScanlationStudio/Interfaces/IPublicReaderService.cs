using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;

namespace MangaScanlationStudio.Interfaces
{
    public interface IPublicReaderService
    {
        Task<PagedResultDto<PublicSeriesUpdateDto>> GetLatestUpdatesAsync(int page = 1, int pageSize = 20);
        Task<PublicSeriesDetailsDto?> GetSeriesDetailsAsync(int seriesId);
        Task<PublicReaderDto?> GetChapterForReadingAsync(int chapterId);
        Task<PagedResultDto<PublicSeriesListItemDto>> SearchSeriesAsync(SeriesSearchParamsDto search);
    }
}
