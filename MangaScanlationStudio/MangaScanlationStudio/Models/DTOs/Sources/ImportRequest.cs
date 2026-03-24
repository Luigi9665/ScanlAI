namespace MangaScanlationStudio.Models.DTOs.Sources
{
    public class LinkSeriesToMangaDexRequest
    {
        public int SeriesId { get; set; }
        public string MangaDexId { get; set; } = string.Empty;
    }

    public class ImportSeriesMetadataRequest
    {
        public int SeriesId { get; set; }
        public string MangaDexId { get; set; } = string.Empty;
        public bool OverwriteExisting { get; set; } = false;
    }

    public class ImportChapterRequest
    {
        public int SeriesId { get; set; }
        public string MangaDexChapterId { get; set; } = string.Empty;
        public bool UseDataSaver { get; set; } = false;
    }

    public class ImportChapterResponse
    {
        public int ChapterId { get; set; }
        public decimal ChapterNumber { get; set; }
        public string? ChapterTitle { get; set; }
        public int TotalPagesImported { get; set; }
        public string Message { get; set; } = string.Empty;
    }

    public class PreviewChapterRequest
    {
        public string MangaDexChapterId { get; set; } = string.Empty;
        public int MaxPages { get; set; } = 5;
        public bool UseDataSaver { get; set; } = false;
    }

    public class PreviewChapterResponse
    {
        public string MangaDexChapterId { get; set; } = string.Empty;
        public string? ChapterNumber { get; set; }
        public string? ChapterTitle { get; set; }
        public int TotalPages { get; set; }
        public List<string> PreviewImageUrls { get; set; } = new();
    }

    public class ImportFullRequest
    {
        public int SeriesId { get; set; }
        public string MangaDexId { get; set; } = string.Empty;
        public bool OverwriteExisting { get; set; } = false;
        public bool UseDataSaver { get; set; } = false;
    }
}
