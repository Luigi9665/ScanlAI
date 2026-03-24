using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using System.Text.RegularExpressions;

namespace MangaScanlationStudio.Services
{
    public class OcrNormalizationService
    {
        public TextBlock MapToCanonicalTextBlock(int panelId, OcrResultDto ocr)
        {
            if (ocr == null)
            {
                throw new ArgumentNullException(nameof(ocr));
            }

            var textType = NormalizeTextType(ocr.TextType);
            var style = ResolveStyleFlags(textType);

            var originalText = NormalizeRawText(ocr.OriginalText);
            var cleanedText = NormalizePreTranslationText(originalText);

            return new TextBlock
            {
                PanelId = panelId,
                SourceBlockId = ocr.GroupId.ToString(),
                X1 = GetCoordinate(ocr.BboxGroup, 0),
                Y1 = GetCoordinate(ocr.BboxGroup, 1),
                X2 = GetCoordinate(ocr.BboxGroup, 2),
                Y2 = GetCoordinate(ocr.BboxGroup, 3),
                OriginalText = originalText,
                CleanedText = cleanedText,
                TranslatedText = string.Empty,
                TextType = textType,
                HexColor = NormalizeHex(ocr.ColorHex),
                IsItalic = style.IsItalic,
                IsBold = style.IsBold,
                HasOutline = style.HasOutline,
                TranslationGroupId = null,
                ReadingOrder = ocr.ReadingOrder ?? ocr.GroupId,
                Confidence = ocr.OcrConfidence,
                NeedsReview = false
            };
        }

        public string NormalizeTextType(string? value)
        {
            var normalized = (value ?? string.Empty).Trim().ToLowerInvariant();

            return normalized switch
            {
                "thought" => "thought",
                "narration" => "narration",
                _ => "dialogue"
            };
        }

        public (bool IsItalic, bool IsBold, bool HasOutline) ResolveStyleFlags(string textType)
        {
            return textType switch
            {
                "thought" => (true, false, false),
                "narration" => (false, true, false),
                _ => (false, false, false)
            };
        }

        public string NormalizeRawText(string? text)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return string.Empty;
            }

            var value = text.Trim();

            if (value.EndsWith("I", StringComparison.Ordinal) &&
                value.Length > 2 &&
                char.IsUpper(value[^2]))
            {
                value = value[..^1] + "!";
            }
            else if (value.EndsWith("l", StringComparison.Ordinal))
            {
                value = value[..^1] + "!";
            }

            value = Regex.Replace(value, @"\s+", " ").Trim();

            return ConvertMostlyUppercaseToSentenceCase(value);
        }

        public string NormalizePreTranslationText(string? text)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return string.Empty;
            }

            var value = text.Trim();

            value = value
                .Replace("’", "'")
                .Replace("`", "'")
                .Replace("“", "\"")
                .Replace("”", "\"")
                .Replace("…", "...");

            value = Regex.Replace(value, @"\s+", " ");
            value = Regex.Replace(value, @"\s+([,.;:!?])", "$1");
            value = Regex.Replace(value, @"([,.;:!?])([^\s])", "$1 $2");
            value = Regex.Replace(value, @"\b i \b", " I ", RegexOptions.None);
            value = Regex.Replace(value, @"\bi'\b", "I'", RegexOptions.IgnoreCase);
            value = value.Replace("_", " ");
            value = Regex.Replace(value, @"\.\s*\.\s*\.", "...");
            value = Regex.Replace(value, @"!\s*!\s*!", "!!!");
            value = Regex.Replace(value, @"\?\s*!\s*!", "?!!");
            value = Regex.Replace(value, @"\b(i)\b", "I");
            value = Regex.Replace(value, @"\b(i')", "I'");
            value = Regex.Replace(value, @"\b(itll)\b", "it'll", RegexOptions.IgnoreCase);
            value = Regex.Replace(value, @"\b(its)\b", "it's", RegexOptions.IgnoreCase);
            value = Regex.Replace(value, @"\b(can not)\b", "cannot", RegexOptions.IgnoreCase);

            return value.Trim();
        }

        public string NormalizeHex(string? hex)
        {
            if (string.IsNullOrWhiteSpace(hex))
            {
                return "#000000";
            }

            var value = hex.Trim().ToUpperInvariant();

            if (Regex.IsMatch(value, "^#[0-9A-F]{6}$"))
            {
                return value;
            }

            return "#000000";
        }

        private static int GetCoordinate(IReadOnlyList<int>? bbox, int index)
        {
            if (bbox == null || bbox.Count <= index)
            {
                return 0;
            }

            return bbox[index];
        }

        private static string ConvertMostlyUppercaseToSentenceCase(string text)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return string.Empty;
            }

            var upperCount = text.Count(char.IsUpper);
            var letterCount = text.Count(char.IsLetter);

            if (letterCount > 0 && (double)upperCount / letterCount > 0.5)
            {
                var lower = text.ToLowerInvariant();
                return char.ToUpperInvariant(lower[0]) + lower[1..];
            }

            return text;
        }
    }
}