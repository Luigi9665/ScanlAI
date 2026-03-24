using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Response;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Services;

namespace MangaScanlationStudio.Interfaces
{
    public interface ITranslationGroupingService
    {
        Task<BuildGroupsResultDto> BuildGroupsForChapterAsync(int chapterId);
        Task<object> GetGroupsForChapterAsync(int chapterId);
        Task<TranslationGroupResponseDto?> PatchGroupAsync(TranslationGroupPatchDto dto);

        Task<bool> MergeGroupDownAsync(int groupId);
        Task<bool> DetachBlockToNewGroupAsync(int blockId);


    }
}