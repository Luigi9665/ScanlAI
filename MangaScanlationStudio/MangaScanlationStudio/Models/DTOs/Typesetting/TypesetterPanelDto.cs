namespace MangaScanlationStudio.Models.DTOs.Typesetting
{
    public class TypesetterPanelDto
    {
        public int PanelId { get; set; }
        public int PageNumber { get; set; }

        public string InputPath { get; set; } = string.Empty;
        public string OutputPath { get; set; } = string.Empty;
        public string? OriginalImagePath { get; set; }

        public int? WatermarkX { get; set; }
        public int? WatermarkY { get; set; }
        public int? WatermarkWidth { get; set; }
        public int? WatermarkHeight { get; set; }

        public int? CreditsX { get; set; }
        public int? CreditsY { get; set; }
        public int? CreditsWidth { get; set; }
        public int? CreditsHeight { get; set; }

        public List<TypesetterTextBlockDto> TextBlocks { get; set; } = new();
    }
}