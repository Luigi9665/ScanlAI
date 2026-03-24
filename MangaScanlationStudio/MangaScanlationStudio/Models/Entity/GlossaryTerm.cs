using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class GlossaryTerm
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(200)]
        public string EnglishTerm { get; set; } = string.Empty; // Es: "Metered Knight"

        [Required]
        [MaxLength(200)]
        public string ItalianTranslation { get; set; } = string.Empty; // Es: "Cavaliere Misurato"

        [Required]
        public int SeriesId { get; set; }
        public Series Series { get; set; } = null!;


        public DateTime AddedAt { get; set; } = DateTime.UtcNow;
    }
}
