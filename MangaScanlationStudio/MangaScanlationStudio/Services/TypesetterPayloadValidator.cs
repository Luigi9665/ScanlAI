using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Typesetting;
using System.Text.RegularExpressions;

namespace MangaScanlationStudio.Services
{
    public class TypesetterPayloadValidator : ITypesetterPayloadValidator
    {
        public void ValidateOrThrow(IReadOnlyCollection<TypesetterPanelDto> panels)
        {
            var errors = new List<string>();

            if (panels == null || panels.Count == 0)
            {
                errors.Add("Il payload typesetter è vuoto.");
                ThrowIfAny(errors);
                return;
            }

            foreach (var panel in panels)
            {
                if (panel.PanelId <= 0)
                {
                    errors.Add("Trovato panelId non valido.");
                }

                if (panel.PageNumber <= 0)
                {
                    errors.Add($"Panel {panel.PanelId}: pageNumber non valido.");
                }

                if (string.IsNullOrWhiteSpace(panel.InputPath))
                {
                    errors.Add($"Panel {panel.PanelId}: inputPath mancante.");
                }
                else if (!File.Exists(panel.InputPath))
                {
                    errors.Add($"Panel {panel.PanelId}: inputPath inesistente ({panel.InputPath}).");
                }

                if (string.IsNullOrWhiteSpace(panel.OutputPath))
                {
                    errors.Add($"Panel {panel.PanelId}: outputPath mancante.");
                }

                if (panel.TextBlocks == null)
                {
                    errors.Add($"Panel {panel.PanelId}: textBlocks null.");
                    continue;
                }

                ValidateBox(
                    errors,
                    $"Panel {panel.PanelId} watermark",
                    panel.WatermarkX,
                    panel.WatermarkY,
                    panel.WatermarkWidth,
                    panel.WatermarkHeight);

                ValidateBox(
                    errors,
                    $"Panel {panel.PanelId} credits",
                    panel.CreditsX,
                    panel.CreditsY,
                    panel.CreditsWidth,
                    panel.CreditsHeight);

                foreach (var block in panel.TextBlocks)
                {
                    if (block.X2 <= block.X1)
                    {
                        errors.Add($"Panel {panel.PanelId}, Block {block.Id}: x2 deve essere > x1.");
                    }

                    if (block.Y2 <= block.Y1)
                    {
                        errors.Add($"Panel {panel.PanelId}, Block {block.Id}: y2 deve essere > y1.");
                    }

                    if (string.IsNullOrWhiteSpace(block.TranslatedText))
                    {
                        errors.Add($"Panel {panel.PanelId}, Block {block.Id}: translatedText mancante.");
                    }

                    if (!IsValidTextType(block.TextType))
                    {
                        errors.Add($"Panel {panel.PanelId}, Block {block.Id}: textType non valido ({block.TextType}).");
                    }

                    if (!IsValidHex(block.HexColor))
                    {
                        errors.Add($"Panel {panel.PanelId}, Block {block.Id}: hexColor non valido ({block.HexColor}).");
                    }

                    if (block.GradientStartHex != null && !IsValidHex(block.GradientStartHex))
                    {
                        errors.Add($"Panel {panel.PanelId}, Block {block.Id}: gradientStartHex non valido ({block.GradientStartHex}).");
                    }

                    if (block.GradientEndHex != null && !IsValidHex(block.GradientEndHex))
                    {
                        errors.Add($"Panel {panel.PanelId}, Block {block.Id}: gradientEndHex non valido ({block.GradientEndHex}).");
                    }

                    ValidateStyleCoherence(errors, panel.PanelId, block);
                }
            }

            ThrowIfAny(errors);
        }

        private static void ValidateBox(
            List<string> errors,
            string label,
            int? x,
            int? y,
            int? width,
            int? height)
        {
            bool anySet = x.HasValue || y.HasValue || width.HasValue || height.HasValue;
            bool allSet = x.HasValue && y.HasValue && width.HasValue && height.HasValue;

            if (anySet && !allSet)
            {
                errors.Add($"{label}: box incompleto. Se un campo è valorizzato, devono esserlo tutti.");
                return;
            }

            if (allSet)
            {
                if (width <= 0)
                {
                    errors.Add($"{label}: width deve essere > 0.");
                }

                if (height <= 0)
                {
                    errors.Add($"{label}: height deve essere > 0.");
                }
            }
        }

        private static void ValidateStyleCoherence(
            List<string> errors,
            int panelId,
            TypesetterTextBlockDto block)
        {
            switch (block.TextType)
            {
                case "thought":
                    if (!block.IsItalic || block.IsBold)
                    {
                        errors.Add($"Panel {panelId}, Block {block.Id}: stile incoerente per thought.");
                    }
                    break;

                case "narration":
                    if (block.IsItalic || !block.IsBold)
                    {
                        errors.Add($"Panel {panelId}, Block {block.Id}: stile incoerente per narration.");
                    }
                    break;

                case "dialogue":
                    if (block.IsItalic || block.IsBold)
                    {
                        errors.Add($"Panel {panelId}, Block {block.Id}: stile incoerente per dialogue.");
                    }
                    break;
            }
        }

        private static bool IsValidTextType(string? value)
        {
            return value is "dialogue" or "thought" or "narration";
        }

        private static bool IsValidHex(string? value)
        {
            return !string.IsNullOrWhiteSpace(value)
                && Regex.IsMatch(value.Trim().ToUpperInvariant(), "^#[0-9A-F]{6}$");
        }

        private static void ThrowIfAny(List<string> errors)
        {
            if (errors.Count == 0)
            {
                return;
            }

            throw new InvalidOperationException(
                "Validazione payload typesetter fallita:\n- " + string.Join("\n- ", errors));
        }
    }
}