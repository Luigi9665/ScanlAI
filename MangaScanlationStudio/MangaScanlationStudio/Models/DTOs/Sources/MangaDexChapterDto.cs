namespace MangaScanlationStudio.Models.DTOs.Sources
{
    // Capitolo singolo — mostrato nella lista capitoli
    public class MangaDexChapterDto
    {
        public string MangaDexChapterId { get; set; } = "";
        public string? Volume { get; set; }
        public string? ChapterNumber { get; set; }
        public string? Title { get; set; }
        public int Pages { get; set; }
        public DateTime? PublishedAt { get; set; }
        public string? ScanlationGroup { get; set; }
        public bool IsUnavailable { get; set; }
        // true se già importato nel nostro DB
        public bool AlreadyImported { get; set; }
    }

    public class MangaDexChapterListDto
    {
        public string MangaDexSeriesId { get; set; } = "";
        public int Total { get; set; }
        public List<MangaDexChapterDto> Chapters { get; set; } = new();
    }
}
