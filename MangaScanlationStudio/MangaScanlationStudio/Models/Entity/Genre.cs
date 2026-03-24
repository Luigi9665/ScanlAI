using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class Genre
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        // Gruppo tag MangaDex: "genre", "theme", "format"
        [MaxLength(50)]
        public string? MangaDexGroup { get; set; }

        // UUID del tag su MangaDex per evitare duplicati
        [MaxLength(100)]
        public string? MangaDexTagId { get; set; }

        public ICollection<Series> Series { get; set; } = new List<Series>();
    }
}
