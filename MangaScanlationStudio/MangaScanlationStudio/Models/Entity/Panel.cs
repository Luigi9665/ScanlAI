using MangaScanlationStudio.Models.Enums;
using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class Panel
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int ChapterId { get; set; }
        public Chapter Chapter { get; set; } = null!;

        public int PageNumber { get; set; }

        [MaxLength(500)]
        public string? OriginalImagePath { get; set; }

        [MaxLength(500)]
        public string? CleanedImagePath { get; set; }

        [MaxLength(500)]
        public string? TranslatedImagePath { get; set; }

        public DateTime UploadedAt { get; set; } = DateTime.UtcNow;

        public int? WatermarkX { get; set; }
        public int? WatermarkY { get; set; }
        public int? WatermarkWidth { get; set; }
        public int? WatermarkHeight { get; set; }

        public bool IsWatermarkConfirmed { get; set; }

        public bool IsWatermarkReviewRequired { get; set; } = false;
        public double? WatermarkConfidence { get; set; }

        public int? CreditsX { get; set; }
        public int? CreditsY { get; set; }
        public int? CreditsWidth { get; set; }
        public int? CreditsHeight { get; set; }

        public bool IsCreditsConfirmed { get; set; } = false;

        public WatermarkSource WatermarkSource { get; set; } = WatermarkSource.None;

        public ICollection<TextBlock> TextBlocks { get; set; } = new List<TextBlock>();
        public ICollection<TranslationGroup> TranslationGroups { get; set; } = new List<TranslationGroup>();
    }
}