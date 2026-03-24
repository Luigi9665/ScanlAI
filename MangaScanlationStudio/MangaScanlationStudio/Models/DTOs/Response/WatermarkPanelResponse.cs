using System.Text.Json.Serialization;

namespace MangaScanlationStudio.Models.DTOs.Response
{
    public class WatermarkPanelResponse
    {
        [JsonPropertyName("panelId")]
        public int PanelId { get; set; }

        [JsonPropertyName("x")]
        public int? X { get; set; }

        [JsonPropertyName("y")]
        public int? Y { get; set; }

        [JsonPropertyName("width")]
        public int? Width { get; set; }

        [JsonPropertyName("height")]
        public int? Height { get; set; }

        [JsonPropertyName("confidence")]
        public double Confidence { get; set; }
    }
}
