namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class PublicSeriesDetailsDto
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public string CoverImagePath { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;

        public string? Author { get; set; }
        public string? Artist { get; set; }
        public string? Studio { get; set; }

        public List<string> Genres { get; set; } = new();
        public List<PublicChapterSummaryDto> Chapters { get; set; } = new();
    }
}
