namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class TranslationGroupDebugDto
    {
        public int Id { get; set; }
        public int PanelId { get; set; }
        public int PageNumber { get; set; }

        public string SourceText { get; set; } = string.Empty;
        public string TranslatedText { get; set; } = string.Empty;
        public string SplitStrategy { get; set; } = string.Empty;
        public bool NeedsReview { get; set; }

        public List<TranslationGroupDebugBlockDto> Blocks { get; set; } = new();
    }
}