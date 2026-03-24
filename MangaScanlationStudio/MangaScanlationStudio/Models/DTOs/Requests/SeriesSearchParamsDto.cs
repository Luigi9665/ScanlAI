namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class SeriesSearchParamsDto
    {
        public string? Title { get; set; }
        public List<string>? Genres { get; set; }
        public string? Status { get; set; } // Es. "Ongoing", "Completed"

        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;
    }
}
