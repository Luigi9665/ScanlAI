using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class TextBlock
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int PanelId { get; set; }
        public Panel Panel { get; set; } = null!;

        // Coordinate bounding box
        public int X1 { get; set; }
        public int Y1 { get; set; }
        public int X2 { get; set; }
        public int Y2 { get; set; }

        // Id tecnico opzionale proveniente da Python OCR
        [MaxLength(100)]
        public string? SourceBlockId { get; set; }

        // OCR raw
        [MaxLength(2000)]
        public string OriginalText { get; set; } = string.Empty;

        // Testo corretto / normalizzato pre-traduzione
        [MaxLength(2000)]
        public string CleanedText { get; set; } = string.Empty;

        // Testo finale assegnato al singolo box
        [MaxLength(2000)]
        public string TranslatedText { get; set; } = string.Empty;

        // dialogue | thought | narration
        [MaxLength(50)]
        public string TextType { get; set; } = "dialogue";

        [MaxLength(7)]
        public string HexColor { get; set; } = "#000000";

        [MaxLength(7)]
        public string? GradientStartHex { get; set; }

        [MaxLength(7)]
        public string? GradientEndHex { get; set; }

        public bool IsItalic { get; set; } = false;
        public bool IsBold { get; set; } = false;
        public bool HasOutline { get; set; } = false;

        public int? TranslationGroupId { get; set; }
        public TranslationGroup? TranslationGroup { get; set; }

        public int ReadingOrder { get; set; } = 0;

        public double? Confidence { get; set; }

        public bool NeedsReview { get; set; } = false;
    }
}