namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class SeriesChapterInfoResponse
    {
        public int SeriesId { get; set; }
        public string SeriesTitle { get; set; } = string.Empty;

        public int TotalChapters { get; set; }
        public decimal? LastChapterNumber { get; set; }
        public List<decimal> ExistingChapterNumbers { get; set; } = new();
    }
}
