using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;

namespace MangaScanlationStudio.Interfaces
{
    public interface IGlossaryService
    {
        Task<List<GlossaryTermDto>> GetGlossaryBySeriesAsync(int seriesId);
        Task<GlossaryTermDto> AddTermAsync(CreateGlossaryTermRequest request);
        Task<GlossaryTermDto?> UpdateTermAsync(int termId, CreateGlossaryTermRequest request);
        Task<bool> DeleteTermAsync(int termId);
    }
}
