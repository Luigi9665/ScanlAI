using MangaScanlationStudio.Models.DTOs.Typesetting;

namespace MangaScanlationStudio.Interfaces
{
    public interface ITypesetterPayloadValidator
    {
        void ValidateOrThrow(IReadOnlyCollection<TypesetterPanelDto> panels);
    }
}