using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;

namespace MangaScanlationStudio.Interfaces
{
    public interface ISeriesService
    {
        Task<SeriesIdResponse> CreateSeriesAsync(CreateSeriesRequest request);
        Task<List<SeriesResponse>> GetAllSeriesAsync();
        Task<SeriesIdResponse> GetSeriesByIdAsync(int id);
        Task<SeriesChapterInfoResponse?> GetSeriesChapterInfoAsync(int seriesId);
        Task<SeriesIdResponse> UpdateSeriesAsync(int id, UpdateSeriesRequest request);
        Task<bool> SoftDeleteSeriesAsync(int id);
    }
}
