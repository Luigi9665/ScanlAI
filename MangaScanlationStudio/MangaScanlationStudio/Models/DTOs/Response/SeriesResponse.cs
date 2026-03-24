using MangaScanlationStudio.Models.Enums;

namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class SeriesResponse
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public SeriesStatus Status { get; set; }
        public string CoverImagePath { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public int TotalChapters { get; set; }

        // Nuovi Dati
        public int? AuthorId { get; set; }
        public string? AuthorName { get; set; }

        public int? ArtistId { get; set; }
        public string? ArtistName { get; set; }

        public int? StudioId { get; set; }
        public string? StudioName { get; set; }

        public List<string> Genres { get; set; } = new List<string>();
    }
}
