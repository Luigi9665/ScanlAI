namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class UpdateTextBlockRequest
    {
        public int Id { get; set; }
        public string OriginalText { get; set; } = string.Empty;
        public string TextType { get; set; } = "dialogue";
        public string HexColor { get; set; } = "#000000";
        public string? GradientStartHex { get; set; } // AGGIUNTO
        public string? GradientEndHex { get; set; }   // AGGIUNTO
        public bool IsItalic { get; set; }
        public bool IsBold { get; set; }
        public bool HasOutline { get; set; }
    }
}
