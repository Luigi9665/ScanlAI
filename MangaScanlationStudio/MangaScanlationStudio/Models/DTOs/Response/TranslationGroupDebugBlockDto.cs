namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class TranslationGroupDebugBlockDto
    {
        public int Id { get; set; }
        public int PanelId { get; set; }
        public int ReadingOrder { get; set; }

        public string OriginalText { get; set; } = string.Empty;
        public string CleanedText { get; set; } = string.Empty;
        public string TranslatedText { get; set; } = string.Empty;

        public string TextType { get; set; } = "dialogue";
        public bool NeedsReview { get; set; }

        public int X1 { get; set; }
        public int Y1 { get; set; }
        public int X2 { get; set; }
        public int Y2 { get; set; }
    }
}