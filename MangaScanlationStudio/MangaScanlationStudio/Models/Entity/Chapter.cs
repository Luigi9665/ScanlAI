using MangaScanlationStudio.Models.Enums;
using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class Chapter
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int SeriesId { get; set; }
        public Series Series { get; set; } = null!;

        // Numero capitolo come decimal per supportare 15.5, 100.1, ecc.
        public decimal ChapterNumber { get; set; }

        // Titolo opzionale del capitolo (es. "Dungeon Boss")
        [MaxLength(300)]
        public string? ChapterTitle { get; set; }

        // Volume di appartenenza (per stagioni/volumi manhwa)
        [MaxLength(20)]
        public string? Volume { get; set; }

        public ChapterStatus Status { get; set; } = ChapterStatus.Uploaded;
        public bool IsDeleted { get; set; } = false;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        // Data pubblicazione originale su MangaDex
        public DateTime? PublishedAt { get; set; }

        // --- Campi MangaDex ---
        [MaxLength(100)]
        public string? MangaDexChapterId { get; set; }   // UUID capitolo su MangaDex

        // Gruppo scanlation originale (info di provenienza)
        [MaxLength(200)]
        public string? ScanlationGroup { get; set; }

        // Numero di pagine (da MangaDex, prima di scaricarle)
        public int? TotalPages { get; set; }

        // Relazione 1-a-molti
        public ICollection<Panel> Panels { get; set; } = new List<Panel>();
    }
}
