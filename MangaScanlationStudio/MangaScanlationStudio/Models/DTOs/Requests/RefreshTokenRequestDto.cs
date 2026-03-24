using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class RefreshTokenRequestDto
    {
        [Required]
        public string RefreshToken { get; set; } = string.Empty;
    }
}
