using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class ForgotPasswordDto
    {
        [Required]
        [EmailAddress]
        public string Email { get; set; } = null!;
    }
}
