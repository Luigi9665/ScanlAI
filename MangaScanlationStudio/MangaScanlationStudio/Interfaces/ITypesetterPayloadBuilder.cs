using MangaScanlationStudio.Models.DTOs.Typesetting;

namespace MangaScanlationStudio.Interfaces
{
    public interface ITypesetterPayloadBuilder
    {
        Task<List<TypesetterPanelDto>> BuildChapterPayloadAsync(int chapterId, bool useCleanedImages);
    }
}