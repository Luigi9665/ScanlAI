namespace MangaScanlationStudio.Models.DTOs.Typesetting
{
    public class TypesetterTextBlockDto
    {
        public int? Id { get; set; }

        public int X1 { get; set; }
        public int Y1 { get; set; }
        public int X2 { get; set; }
        public int Y2 { get; set; }

        public string OriginalText { get; set; } = string.Empty;
        public string TranslatedText { get; set; } = string.Empty;

        public string TextType { get; set; } = "dialogue";
        public bool IsItalic { get; set; }
        public bool IsBold { get; set; }
        public bool HasOutline { get; set; }

        public string HexColor { get; set; } = "#000000";
        public string? GradientStartHex { get; set; }
        public string? GradientEndHex { get; set; }

        public int? TranslationGroupId { get; set; }
        public bool? NeedsReview { get; set; }
    }
}