namespace MangaScanlationStudio.Models.DTOs.Response
{
    public class TranslationGroupResponseDto
    {
        public int Id { get; set; }
        public int PanelId { get; set; }
        public string SourceText { get; set; } = string.Empty;
        public string TranslatedText { get; set; } = string.Empty;
        public string SplitStrategy { get; set; } = string.Empty;
        public bool NeedsReview { get; set; }
        public List<TextBlockResponseDto> Blocks { get; set; } = new List<TextBlockResponseDto>();
    }

    public class TextBlockResponseDto
    {
        public int Id { get; set; }
        public int PanelId { get; set; }
        public int ReadingOrder { get; set; }
        public string OriginalText { get; set; } = string.Empty;
        public string CleanedText { get; set; } = string.Empty;
        public string TranslatedText { get; set; } = string.Empty;
        public string TextType { get; set; } = string.Empty;
        public bool NeedsReview { get; set; }
    }
}
