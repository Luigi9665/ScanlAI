namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class PublicSeriesUpdateDto
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string CoverImagePath { get; set; } = string.Empty;
        public List<PublicChapterSummaryDto> LatestChapters { get; set; } = new();
    }

    public class PublicChapterSummaryDto
    {
        public int Id { get; set; }
        public decimal ChapterNumber { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
