using MangaScanlationStudio.Models.Enums;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class UpdateChapterStatusRequest
    {
        public ChapterStatus NewStatus { get; set; }
    }
}
