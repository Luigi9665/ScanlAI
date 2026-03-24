using MangaScanlationStudio.Models.Enums;

namespace MangaScanlationStudio.Models.DTOs.Responses
{
    // Aggiungiamo un DTO leggero per i capitoli dentro la serie
    public class ChapterItemDto
    {
        public int Id { get; set; }
        public decimal ChapterNumber { get; set; }
        public string Status { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public int TotalPanels { get; set; }
    }

    public class SeriesIdResponse
    {
        public int Id { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public SeriesStatus Status { get; set; }
        public string CoverImagePath { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public int TotalChapters { get; set; }

        public int? AuthorId { get; set; }
        public string? AuthorName { get; set; }

        public int? ArtistId { get; set; }
        public string? ArtistName { get; set; }

        public int? StudioId { get; set; }
        public string? StudioName { get; set; }

        public List<string> Genres { get; set; } = new List<string>();

        // Aggiungi la lista dei capitoli
        public List<ChapterItemDto> Chapters { get; set; } = new List<ChapterItemDto>();
    }
}
