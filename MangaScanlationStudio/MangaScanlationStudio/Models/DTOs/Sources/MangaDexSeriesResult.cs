namespace MangaScanlationStudio.Models.DTOs.Sources
{
    // Risultato search — mostrato nella UI di selezione
    public class MangaDexSeriesResultDto
    {
        public string MangaDexId { get; set; } = "";
        public string TitleEn { get; set; } = "";
        public string? TitleOriginal { get; set; }
        public string? DescriptionEn { get; set; }
        public string? DescriptionIt { get; set; }
        public string? CoverUrl { get; set; }
        public string? Status { get; set; }
        public int? Year { get; set; }
        public List<string> Genres { get; set; } = new();
        public string? AuthorName { get; set; }
        public string? ArtistName { get; set; }
        public string? LastChapter { get; set; }
        public string? LastVolume { get; set; }
    }
}
