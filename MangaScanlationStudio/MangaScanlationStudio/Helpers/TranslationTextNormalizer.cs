using System.Text.RegularExpressions;

namespace MangaScanlationStudio.Helpers
{
    public static class TranslationTextNormalizer
    {
        public static string NormalizeForTranslationInput(string? text)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return string.Empty;
            }

            string value = text.Trim();

            value = Regex.Replace(value, @"\s+", " ");

            value = value
                .Replace(" ,", ",")
                .Replace(" .", ".")
                .Replace(" ;", ";")
                .Replace(" :", ":")
                .Replace(" !", "!")
                .Replace(" ?", "?");

            value = Regex.Replace(value, @"(\.\s*){2,}", "...");
            value = Regex.Replace(value, @";\s*(\.\s*)+", "...");

            value = Regex.Replace(value, @"\bi\b", "I");

            value = Regex.Replace(
                value,
                @"(?<=[.!?])\s+([a-z])",
                m => " " + m.Groups[1].Value.ToUpperInvariant());

            return value.Trim();
        }

        public static string NormalizeTranslatedOutput(string? text)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return string.Empty;
            }

            string value = text.Trim();

            value = Regex.Replace(value, @"\s+", " ");

            value = value
                .Replace(" ,", ",")
                .Replace(" .", ".")
                .Replace(" ;", ";")
                .Replace(" :", ":")
                .Replace(" !", "!")
                .Replace(" ?", "?");

            value = Regex.Replace(value, @"(\.\s*){2,}", "...");
            value = Regex.Replace(value, @";\s*(\.\s*)+", "...");

            return value.Trim();
        }

        public static string NormalizeInline(string? text)
        {
            if (string.IsNullOrWhiteSpace(text))
            {
                return string.Empty;
            }

            string value = text.Trim();

            value = Regex.Replace(value, @"\s+", " ");
            value = value.Replace(" ,", ",");
            value = value.Replace(" .", ".");
            value = value.Replace(" !", "!");
            value = value.Replace(" ?", "?");
            value = value.Replace(" :", ":");
            value = value.Replace(" ;", ";");

            return value.Trim();
        }
    }
}