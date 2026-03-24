namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class PublicReaderDto
    {
        public int ChapterId { get; set; }
        public decimal ChapterNumber { get; set; }
        public int SeriesId { get; set; }
        public string SeriesTitle { get; set; } = string.Empty;
        public List<string> Pages { get; set; } = new();
    }
}
