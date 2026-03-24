using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Typesetting;
using MangaScanlationStudio.Models.Entity;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Services
{
    public class TypesetterPayloadBuilder : ITypesetterPayloadBuilder
    {
        private static readonly string[] NoiseFragments =
        {
            "asurascans",
            "asurascanscom",
            "read at",
            "for the fastest releases",
            "dreamtoon"
        };

        private readonly ApplicationDbContext _context;
        private readonly IWebHostEnvironment _env;

        public TypesetterPayloadBuilder(ApplicationDbContext context, IWebHostEnvironment env)
        {
            _context = context;
            _env = env;
        }

        /// <summary>
        /// Costruisce il payload per il capitolo.
        /// useCleanedImages = false  -> usa OriginalImagePath (per cleaning / clean+typeset)
        /// useCleanedImages = true   -> usa CleanedImagePath  (per typeset finale)
        /// </summary>
        public async Task<List<TypesetterPanelDto>> BuildChapterPayloadAsync(int chapterId, bool useCleanedImages)
        {
            var chapter = await _context.Chapters
                .Include(c => c.Panels)
                    .ThenInclude(p => p.TextBlocks)
                .FirstOrDefaultAsync(c => c.Id == chapterId);

            if (chapter == null)
                throw new Exception("Capitolo non trovato.");

            var payload = new List<TypesetterPanelDto>();

            foreach (var panel in (chapter.Panels ?? new List<Panel>()).OrderBy(p => p.PageNumber))
            {
                // Scegli il path in base allo step
                string? baseImagePath = useCleanedImages
                    ? panel.CleanedImagePath
                    : panel.OriginalImagePath;

                if (string.IsNullOrWhiteSpace(baseImagePath))
                {
                    // Messaggio diverso a seconda dello scenario
                    var msg = useCleanedImages
                        ? $"Il pannello {panel.Id} non ha CleanedImagePath valorizzato."
                        : $"Il pannello {panel.Id} non ha OriginalImagePath valorizzato.";

                    throw new InvalidOperationException(msg);
                }

                var allBlocks = (panel.TextBlocks ?? new List<TextBlock>())
                    .OrderBy(tb => tb.ReadingOrder)
                    .ThenBy(tb => tb.Y1)
                    .ThenBy(tb => tb.X1)
                    .ToList();

                // Come prima: i blocchi candidati a render
                var pendingBlocks = allBlocks
                    .Where(IsRenderableCandidate)
                    .Where(tb => string.IsNullOrWhiteSpace(tb.TranslatedText))
                    .Select(tb => tb.Id)
                    .ToList();

                if (useCleanedImages && pendingBlocks.Count > 0)
                {
                    // Solo nello step finale typeset richiediamo che tutto sia tradotto
                    throw new InvalidOperationException(
                        $"Il pannello {panel.Id} contiene blocchi ancora non tradotti: {string.Join(", ", pendingBlocks)}");
                }

                var textBlocks = allBlocks
                    .Where(IsRenderableCandidate)
                    .Where(tb => !string.IsNullOrWhiteSpace(tb.TranslatedText))
                    .Select(MapTextBlock)
                    .ToList();

                // Per lo step RAW possiamo generare comunque output *_final (il python farà prima cleaning poi typeset)
                string inputPath = ToAbsolutePath(baseImagePath);
                string outputPath = useCleanedImages
                    ? inputPath.Replace("_cleaned", "_final", StringComparison.OrdinalIgnoreCase)
                    : inputPath.Replace("_raw", "_final", StringComparison.OrdinalIgnoreCase);

                payload.Add(new TypesetterPanelDto
                {
                    PanelId = panel.Id,
                    PageNumber = panel.PageNumber,
                    InputPath = inputPath,
                    OutputPath = outputPath,
                    OriginalImagePath = string.IsNullOrWhiteSpace(panel.OriginalImagePath)
                        ? null
                        : ToAbsolutePath(panel.OriginalImagePath),
                    WatermarkX = panel.IsWatermarkConfirmed ? panel.WatermarkX : null,
                    WatermarkY = panel.IsWatermarkConfirmed ? panel.WatermarkY : null,
                    WatermarkWidth = panel.IsWatermarkConfirmed ? panel.WatermarkWidth : null,
                    WatermarkHeight = panel.IsWatermarkConfirmed ? panel.WatermarkHeight : null,
                    CreditsX = panel.IsCreditsConfirmed ? panel.CreditsX : null,
                    CreditsY = panel.IsCreditsConfirmed ? panel.CreditsY : null,
                    CreditsWidth = panel.IsCreditsConfirmed ? panel.CreditsWidth : null,
                    CreditsHeight = panel.IsCreditsConfirmed ? panel.CreditsHeight : null,
                    TextBlocks = textBlocks
                });
            }

            return payload;
        }

        private TypesetterTextBlockDto MapTextBlock(TextBlock block)
        {
            var textType = NormalizeTextType(block.TextType);

            return new TypesetterTextBlockDto
            {
                Id = block.Id,
                X1 = block.X1,
                Y1 = block.Y1,
                X2 = block.X2,
                Y2 = block.Y2,
                OriginalText = block.CleanedText,
                TranslatedText = (block.TranslatedText ?? string.Empty).Trim(),
                TextType = textType,
                IsItalic = textType == "thought",
                IsBold = textType == "narration",
                HasOutline = block.HasOutline,
                HexColor = NormalizeHex(block.HexColor),
                GradientStartHex = NormalizeOptionalHex(block.GradientStartHex),
                GradientEndHex = NormalizeOptionalHex(block.GradientEndHex),
                TranslationGroupId = block.TranslationGroupId,
                NeedsReview = block.NeedsReview
            };
        }

        private static bool IsRenderableCandidate(TextBlock block)
        {
            var text = (block.CleanedText ?? string.Empty).Trim();

            if (string.IsNullOrWhiteSpace(text))
                return false;

            var lower = text.ToLowerInvariant();
            return !NoiseFragments.Any(noise => lower.Contains(noise));
        }

        private string ToAbsolutePath(string relativePath)
        {
            var normalized = relativePath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            return Path.Combine(_env.WebRootPath, normalized);
        }

        private static string NormalizeTextType(string? value)
        {
            var normalized = (value ?? string.Empty).Trim().ToLowerInvariant();

            return normalized switch
            {
                "thought" => "thought",
                "narration" => "narration",
                _ => "dialogue"
            };
        }

        private static string NormalizeHex(string? hex)
        {
            if (string.IsNullOrWhiteSpace(hex))
                return "#000000";

            var value = hex.Trim().ToUpperInvariant();

            return System.Text.RegularExpressions.Regex.IsMatch(value, "^#[0-9A-F]{6}$")
                ? value
                : "#000000";
        }

        private static string? NormalizeOptionalHex(string? hex)
        {
            if (string.IsNullOrWhiteSpace(hex))
                return null;

            var value = hex.Trim().ToUpperInvariant();

            return System.Text.RegularExpressions.Regex.IsMatch(value, "^#[0-9A-F]{6}$")
                ? value
                : null;
        }
    }
}
