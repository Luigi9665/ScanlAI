namespace MangaScanlationStudio.Models.DTOs.Sources;

public class MangaFireImportSeriesRequest
{
    public string Title { get; set; } = string.Empty;
    public string? Status { get; set; }
    public string? CoverUrl { get; set; }
    public string? Description { get; set; }
}
