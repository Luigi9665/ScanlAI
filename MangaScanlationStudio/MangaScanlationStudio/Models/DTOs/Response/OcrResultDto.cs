using System.Text.Json.Serialization;

namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class OcrResultDto
    {
        [JsonPropertyName("group_id")]
        public int GroupId { get; set; }

        [JsonPropertyName("bbox_group")]
        public List<int> BboxGroup { get; set; } = new();

        [JsonPropertyName("original_text")]
        public string OriginalText { get; set; } = string.Empty;

        [JsonPropertyName("translated_text")]
        public string TranslatedText { get; set; } = string.Empty;

        [JsonPropertyName("text_type")]
        public string TextType { get; set; } = "dialogue";

        [JsonPropertyName("color_hex")]
        public string ColorHex { get; set; } = "#000000";

        [JsonPropertyName("ocr_confidence")]
        public double? OcrConfidence { get; set; }

        [JsonPropertyName("reading_order")]
        public int? ReadingOrder { get; set; }

        [JsonPropertyName("translation_group")]
        public int? TranslationGroup { get; set; }

        [JsonPropertyName("translation_group_text")]
        public string? TranslationGroupText { get; set; }
    }
}