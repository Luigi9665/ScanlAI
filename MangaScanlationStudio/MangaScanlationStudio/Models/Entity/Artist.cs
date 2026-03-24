using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class Artist
    {
        [Key]
        public int Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;

        public bool IsDeleted { get; set; } = false;

        // Relazione 1-a-Molti
        public ICollection<Series> Series { get; set; } = new List<Series>();
    }
}
