using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Enums;

namespace MangaScanlationStudio.Interfaces
{
    public interface IChapterService
    {
        Task<ChapterResponse> CreateChapterWithRawsAsync(CreateChapterRequest request);
        Task<ChapterResponse> GetChapterByIdAsync(int id);

        Task<object> GetChapterTextBlocksAsync(int chapterId);

        Task<bool> ResetChapterTextBlocksAsync(int chapterId);
        Task<PagedResultDto<ChapterListResponse>> GetEditorDashboardChaptersAsync(int pageNumber, int pageSize, ChapterStatus? statusFilter);

        // Fase 1: salva le correzioni dei testi OCR
        Task UpdateTextBlocksOriginalTextAsync(List<UpdateTextBlockRequest> updates);

        // Fase 2: salva la revisione watermark di ogni panel
        Task UpdatePanelWatermarksAsync(List<UpdatePanelWatermarkRequest> updates);


        // Fase 3: salva la revisione credits di ogni panel
        Task UpdatePanelCreditsAsync(List<UpdatePanelCreditsRequest> updates);



        // Completa revisione: controlla che tutto sia approvato e avanza lo stato
        Task<bool> CompleteRevisionAsync(int chapterId);

        Task<bool> ForceUnlockChapterAsync(int chapterId);

        Task<ChapterResponse?> RevertChapterStatusAsync(int chapterId, ChapterStatus newStatus);
        Task<bool> DeleteChapterAsync(int chapterId);
    }
}
