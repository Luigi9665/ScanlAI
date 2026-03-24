using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class CreateNamedEntityRequest
    {
        [Required]
        [MaxLength(100)]
        public string Name { get; set; } = string.Empty;
    }
}
