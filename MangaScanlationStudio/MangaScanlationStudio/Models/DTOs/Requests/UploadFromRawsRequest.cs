using System.Text.Json.Serialization;

namespace MangaScanlationStudio.Models.DTOs.Requests;

public class UploadFromRawsRequest
{
    public int SeriesId { get; set; }
    public int ChapterNumber { get; set; }
    public string RawsFolderName { get; set; } = string.Empty;
    /// <summary>
    /// Se non null, carica solo i file il cui nome è in questa lista.
    /// null = carica tutto il contenuto della cartella.
    /// </summary>
    [JsonPropertyName("includeFiles")]
    public List<string>? IncludeFiles { get; set; }
}
