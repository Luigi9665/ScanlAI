using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class RegisterUserDto
    {
        [Required]
        [MaxLength(50)]
        public string FirstName { get; set; } = string.Empty;
        [Required]
        [MaxLength(50)]
        public string LastName { get; set; } = string.Empty;
        [EmailAddress]
        [Required]
        public string Email { get; set; } = string.Empty;
        [Required]
        [Compare(nameof(Email))]
        public string ConfirmEmail { get; set; } = string.Empty;
        [Required]
        public string Password { get; set; } = string.Empty;
        [Required]
        [Compare(nameof(Password))]
        public string ConfirmPassword { get; set; } = string.Empty;
        [Required]
        [MaxLength(32)]
        public string UserName { get; set; } = string.Empty;

    }
}
