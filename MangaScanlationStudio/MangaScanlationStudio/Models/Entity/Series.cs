using MangaScanlationStudio.Models.Enums;
using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class Series
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(200)]
        public string Title { get; set; } = string.Empty;

        // Titolo originale (ko, ja, ecc.)
        [MaxLength(200)]
        public string? OriginalTitle { get; set; }

        public int? AuthorId { get; set; }
        public Author? Author { get; set; }

        public int? ArtistId { get; set; }
        public Artist? Artist { get; set; }

        public int? StudioId { get; set; }
        public Studio? Studio { get; set; }

        [MaxLength(2000)]
        public string Description { get; set; } = string.Empty;

        // Descrizione in italiano (se disponibile su MangaDex)
        [MaxLength(2000)]
        public string? DescriptionIt { get; set; }

        public SeriesStatus Status { get; set; } = SeriesStatus.Ongoing;
        public bool IsDeleted { get; set; } = false;

        [MaxLength(500)]
        public string CoverImagePath { get; set; } = string.Empty;

        public int? PublicationYear { get; set; }

        // Stagioni / Volumi — aggiunto per manhwa con stagioni multiple
        public int? TotalVolumes { get; set; }
        public int? TotalChapters { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
        public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

        // --- Campi MangaDex ---
        [MaxLength(100)]
        public string? MangaDexId { get; set; }         // UUID serie su MangaDex

        [MaxLength(500)]
        public string? CoverImageUrl { get; set; }      // URL originale copertura (fallback se non scaricata)

        // Relazioni
        public ICollection<Chapter> Chapters { get; set; } = new List<Chapter>();
        public ICollection<GlossaryTerm> GlossaryTerms { get; set; } = new List<GlossaryTerm>();
        public ICollection<Genre> Genres { get; set; } = new List<Genre>();
    }
}
