namespace MangaScanlationStudio.Models.DTOs.Sources;

// ─────────────────────────────────────────────────────────────────────────────
// DTOs per il microservizio MangaFire (Python su porta 8002).
// La serializzazione usa JsonNamingPolicy.SnakeCaseLower perché
// il microservizio Python restituisce JSON in snake_case.
// ─────────────────────────────────────────────────────────────────────────────

/// <summary>Risultato di ricerca / metadati di una serie su MangaFire.</summary>
public class MangaFireSeriesDto
{
    public string MangaFireId   { get; set; } = string.Empty;
    public string Title         { get; set; } = string.Empty;
    public string? OriginalTitle { get; set; }
    public string? CoverUrl     { get; set; }
    public string? Status       { get; set; }
    public int?    Year         { get; set; }
    public List<string> Genres  { get; set; } = [];
    public string SeriesUrl     { get; set; } = string.Empty;
}

/// <summary>Singolo capitolo disponibile su MangaFire.</summary>
public class MangaFireChapterDto
{
    public string  MangaFireChapterId { get; set; } = string.Empty;
    public string? ChapterNumber      { get; set; }
    public string? Title              { get; set; }
    public string  Language           { get; set; } = "en";
    public string? PublishedAt        { get; set; }
    public string  ChapterUrl         { get; set; } = string.Empty;
    public int?    PageCount          { get; set; }
}

/// <summary>Singolo panel scaricato su disco.</summary>
public class MangaFirePanelDto
{
    public int    Index         { get; set; }
    public string Filename      { get; set; } = string.Empty;
    public string LocalPath     { get; set; } = string.Empty;
    public int    Width         { get; set; }
    public int    Height        { get; set; }
    public long   FileSizeBytes { get; set; }
}

/// <summary>Risultato del download di un capitolo (dal microservizio Python).</summary>
public class MangaFireDownloadResultDto
{
    public bool   Success          { get; set; }
    public string ChapterId        { get; set; } = string.Empty;
    public int    PanelsDownloaded { get; set; }
    public List<MangaFirePanelDto> Panels { get; set; } = [];
    public List<string>            Errors { get; set; } = [];
}

// ─── Request dal frontend C# ──────────────────────────────────────────────────

/// <summary>Body per POST /api/MangaFire/chapter/download.</summary>
public class MangaFireDownloadRequest
{
    /// <summary>URL del capitolo su MangaFire (es. https://mangafire.to/read/...).</summary>
    public string ChapterUrl { get; set; } = string.Empty;

    /// <summary>
    /// Identificatore univoco usato come nome cartella.
    /// Convenzione: "{seriesSlug}-ch{numero}" (es. "solo-leveling-ch1").
    /// </summary>
    public string ChapterId  { get; set; } = string.Empty;
}
