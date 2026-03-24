using System.Text.Json.Serialization;

namespace MangaScanlationStudio.Models.DTOs.Response
{
    public class WatermarkDetectionResponse
    {
        [JsonPropertyName("results")]
        public List<WatermarkPanelResponse> Results { get; set; } = new List<WatermarkPanelResponse>();
    }
}
