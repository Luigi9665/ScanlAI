using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class PasswordResetToken
    {
        [Key]
        public Guid Id { get; set; }

        [Required]
        public string UserId { get; set; } = string.Empty;

        public ApplicationUser User { get; set; } = null!;

        [Required]
        [MaxLength(200)]
        public string Token { get; set; } = string.Empty;

        [Required]
        public DateTime ExpiresAt { get; set; }

        public DateTime? UsedAt { get; set; }

        [Required]
        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public bool IsUsed => UsedAt.HasValue;

        public bool IsExpired => DateTime.UtcNow > ExpiresAt;
    }
}
