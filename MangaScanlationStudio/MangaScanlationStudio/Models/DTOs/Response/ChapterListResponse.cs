using MangaScanlationStudio.Models.Enums;

namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class ChapterListResponse
    {
        public int Id { get; set; }
        public int SeriesId { get; set; }
        public string SeriesTitle { get; set; } = string.Empty;
        public decimal ChapterNumber { get; set; }
        public ChapterStatus Status { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
