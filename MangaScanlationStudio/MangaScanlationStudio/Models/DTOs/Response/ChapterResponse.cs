namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class ChapterResponse
    {
        public int Id { get; set; }
        public int SeriesId { get; set; }
        public string SeriesTitle { get; set; } = string.Empty;
        public decimal ChapterNumber { get; set; }
        public int TotalPanels { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
