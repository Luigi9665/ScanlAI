
namespace MangaScanlationStudio.DTOs.MangaDex
{
    public class MdCollectionResponse<T>
    {
        public string Result { get; set; } = "";
        public List<T> Data { get; set; } = new();
        public int Limit { get; set; }
        public int Offset { get; set; }
        public int Total { get; set; }
    }

    public class MdSingleResponse<T>
    {
        public string Result { get; set; } = "";
        public T? Data { get; set; }
    }

    // --- Manga ---
    public class MdManga
    {
        public string Id { get; set; } = "";
        public string Type { get; set; } = "";
        public MdMangaAttributes Attributes { get; set; } = new();
        public List<MdRelationship> Relationships { get; set; } = new();
    }

    public class MdMangaAttributes
    {
        public Dictionary<string, string> Title { get; set; } = new();
        public List<Dictionary<string, string>> AltTitles { get; set; } = new();
        public Dictionary<string, string> Description { get; set; } = new();
        public string? Status { get; set; }
        public int? Year { get; set; }
        public string? LastVolume { get; set; }
        public string? LastChapter { get; set; }
        public string? OriginalLanguage { get; set; }
        public string? ContentRating { get; set; }
        public List<MdTag> Tags { get; set; } = new();
        public bool ChapterNumbersResetOnNewVolume { get; set; }
        public string? LatestUploadedChapter { get; set; }
        public DateTime? CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
    }

    public class MdTag
    {
        public string Id { get; set; } = "";
        public string Type { get; set; } = "";
        public MdTagAttributes Attributes { get; set; } = new();
    }

    public class MdTagAttributes
    {
        public Dictionary<string, string> Name { get; set; } = new();
        public string? Group { get; set; }
    }

    public class MdRelationship
    {
        public string Id { get; set; } = "";
        public string Type { get; set; } = "";
        public MdRelationshipAttributes? Attributes { get; set; }
        public string? Related { get; set; }
    }

    public class MdRelationshipAttributes
    {
        // Author / Artist
        public string? Name { get; set; }
        // Cover art
        public string? FileName { get; set; }
        public string? Volume { get; set; }
    }

    // --- Chapter ---
    public class MdChapter
    {
        public string Id { get; set; } = "";
        public string Type { get; set; } = "";
        public MdChapterAttributes Attributes { get; set; } = new();
        public List<MdRelationship> Relationships { get; set; } = new();
    }

    public class MdChapterAttributes
    {
        public string? Volume { get; set; }
        public string? Chapter { get; set; }
        public string? Title { get; set; }
        public string? TranslatedLanguage { get; set; }
        public string? ExternalUrl { get; set; }
        public bool IsUnavailable { get; set; }
        public DateTime? PublishAt { get; set; }
        public DateTime? ReadableAt { get; set; }
        public DateTime? CreatedAt { get; set; }
        public int Pages { get; set; }
    }

    // --- At-Home (Pagine) ---
    public class MdAtHomeResponse
    {
        public string Result { get; set; } = "";
        public string BaseUrl { get; set; } = "";
        public MdAtHomeChapter Chapter { get; set; } = new();
    }

    public class MdAtHomeChapter
    {
        public string Hash { get; set; } = "";
        public List<string> Data { get; set; } = new();
        public List<string> DataSaver { get; set; } = new();
    }
}
