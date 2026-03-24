using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class CreateGlossaryTermRequest
    {
        [Required(ErrorMessage = "Il termine inglese è obbligatorio.")]
        [MaxLength(200)]
        public string EnglishTerm { get; set; } = string.Empty;

        [Required(ErrorMessage = "La traduzione italiana è obbligatoria.")]
        [MaxLength(200)]
        public string ItalianTranslation { get; set; } = string.Empty;

        [Required]
        public int SeriesId { get; set; }
    }
}
