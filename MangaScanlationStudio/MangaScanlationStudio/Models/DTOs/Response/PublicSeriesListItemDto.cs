namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class PublicSeriesListItemDto
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string CoverImagePath { get; set; } = string.Empty;
        public List<string> Genres { get; set; } = new();
        public string Status { get; set; } = string.Empty;

        // Numero di capitoli pubblicati (utile per mostrare all'utente quanto c'è da leggere)
        public int PublishedChaptersCount { get; set; }
    }
}
