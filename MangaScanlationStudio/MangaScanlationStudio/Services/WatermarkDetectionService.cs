using MangaScanlationStudio.Models.DTOs.Response;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Models.Enums;
using Microsoft.EntityFrameworkCore;
using System.Diagnostics;
using System.Text.Json;
using SixLabors.ImageSharp;

namespace MangaScanlationStudio.Services
{
    public class WatermarkDetectionService
    {
        private const double ConfidenceThreshold = 0.50;

        private readonly ApplicationDbContext _db;
        private readonly IWebHostEnvironment _env;
        private readonly ILogger<WatermarkDetectionService> _logger;

        private readonly string _pythonScriptsPath;
        private readonly string _pythonExe;

        public WatermarkDetectionService(
            ApplicationDbContext db,
            IWebHostEnvironment env,
            ILogger<WatermarkDetectionService> logger,
            IConfiguration configuration)
        {
            _db = db;
            _env = env;
            _logger = logger;
            _pythonScriptsPath = configuration["Pipeline:ScriptsPath"] ?? "/app/PythonScripts";
            _pythonExe = configuration["Pipeline:PythonExe"] ?? "python3";
        }

        public async Task DetectForChapterAsync(int chapterId)
        {
            var panels = await _db.Panels
                .Where(p => p.ChapterId == chapterId && p.OriginalImagePath != null)
                .ToListAsync();

            if (!panels.Any())
            {
                return;
            }

            var payload = new
            {
                panels = panels.Select(p => new
                {
                    panelId = p.Id,
                    imagePath = ToAbsolutePath(p.OriginalImagePath!)
                }).ToList()
            };

            string tempFolder = Path.GetTempPath();
            string inputJsonPath = Path.Combine(tempFolder, $"detect_in_{chapterId}.json");
            string outputJsonPath = Path.Combine(tempFolder, $"detect_out_{chapterId}.json");

            await File.WriteAllTextAsync(inputJsonPath, JsonSerializer.Serialize(payload));

            string scriptPath = Path.Combine(_pythonScriptsPath, "detect_watermarks_batch.py");

            var processStartInfo = new ProcessStartInfo
            {
                FileName = _pythonExe,
                Arguments = $"\"{scriptPath}\" \"{inputJsonPath}\" \"{outputJsonPath}\"",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = _pythonScriptsPath
            };

            using (var process = Process.Start(processStartInfo))
            {
                if (process == null)
                {
                    throw new Exception("Impossibile avviare il processo Python per il watermark detection.");
                }

                string output = await process.StandardOutput.ReadToEndAsync();
                string error = await process.StandardError.ReadToEndAsync();

                await process.WaitForExitAsync();

                _logger.LogInformation("Watermark detection Python output:\n{Output}", output);

                if (!string.IsNullOrWhiteSpace(error))
                {
                    _logger.LogWarning("Watermark detection Python error:\n{Error}", error);
                }

                if (process.ExitCode != 0)
                {
                    throw new Exception($"Errore nello script Python (Detection): {error}");
                }
            }

            if (!File.Exists(outputJsonPath))
            {
                throw new Exception("File di output JSON watermark non trovato.");
            }

            string resultJson = await File.ReadAllTextAsync(outputJsonPath);
            var detectionResult = JsonSerializer.Deserialize<WatermarkDetectionResponse>(resultJson);

            if (detectionResult == null)
            {
                CleanupTempFiles(inputJsonPath, outputJsonPath);
                return;
            }

            foreach (var result in detectionResult.Results)
            {
                var dbPanel = panels.FirstOrDefault(p => p.Id == result.PanelId);
                if (dbPanel == null || string.IsNullOrWhiteSpace(dbPanel.OriginalImagePath))
                {
                    continue;
                }

                dbPanel.WatermarkConfidence = result.Confidence;

                string absoluteImagePath = ToAbsolutePath(dbPanel.OriginalImagePath);
                var imageInfo = await GetImageSizeAsync(absoluteImagePath);

                bool isValidDetection =
                    result.Confidence >= ConfidenceThreshold &&
                    result.X.HasValue &&
                    result.Y.HasValue &&
                    result.Width.HasValue &&
                    result.Height.HasValue &&
                    IsValidBox(
                        result.X.Value,
                        result.Y.Value,
                        result.Width.Value,
                        result.Height.Value,
                        imageInfo.Width,
                        imageInfo.Height);

                if (isValidDetection)
                {
                    dbPanel.WatermarkX = result.X;
                    dbPanel.WatermarkY = result.Y;
                    dbPanel.WatermarkWidth = result.Width;
                    dbPanel.WatermarkHeight = result.Height;

                    dbPanel.WatermarkSource = WatermarkSource.AutoDetected;
                    dbPanel.IsWatermarkConfirmed = true;
                    dbPanel.IsWatermarkReviewRequired = false;
                }
                else
                {
                    dbPanel.WatermarkX = null;
                    dbPanel.WatermarkY = null;
                    dbPanel.WatermarkWidth = null;
                    dbPanel.WatermarkHeight = null;

                    dbPanel.WatermarkSource = WatermarkSource.None;
                    dbPanel.IsWatermarkConfirmed = false;
                    dbPanel.IsWatermarkReviewRequired = true;
                }
            }

            await _db.SaveChangesAsync();
            CleanupTempFiles(inputJsonPath, outputJsonPath);
        }

        private string ToAbsolutePath(string relativePath)
        {
            string normalized = relativePath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
            return Path.Combine(_env.WebRootPath, normalized);
        }

        private static bool IsValidBox(int x, int y, int width, int height, int imageWidth, int imageHeight)
        {
            if (width <= 0 || height <= 0)
            {
                return false;
            }

            if (x < 0 || y < 0)
            {
                return false;
            }

            if (x >= imageWidth || y >= imageHeight)
            {
                return false;
            }

            if (x + width > imageWidth || y + height > imageHeight)
            {
                return false;
            }

            return true;
        }

        private static async Task<(int Width, int Height)> GetImageSizeAsync(string path)
        {
            await using var stream = File.OpenRead(path);
            var info = await Image.IdentifyAsync(stream);

            if (info == null)
            {
                throw new InvalidOperationException($"Impossibile leggere le dimensioni dell'immagine: {path}");
            }

            return (info.Width, info.Height);
        }

        private static void CleanupTempFiles(string inputJsonPath, string outputJsonPath)
        {
            if (File.Exists(inputJsonPath))
            {
                File.Delete(inputJsonPath);
            }

            if (File.Exists(outputJsonPath))
            {
                File.Delete(outputJsonPath);
            }
        }

        public async Task DetectForPanelAsync(int panelId)
        {
            var panel = await _db.Panels.FirstOrDefaultAsync(p => p.Id == panelId && p.OriginalImagePath != null);
            if (panel == null) return;

            var payload = new
            {
                panels = new[]
                {
            new { panelId = panel.Id, imagePath = ToAbsolutePath(panel.OriginalImagePath) }
        }
            };

            string tempFolder = Path.GetTempPath();
            string inputJsonPath = Path.Combine(tempFolder, $"detect_in_panel_{panelId}.json");
            string outputJsonPath = Path.Combine(tempFolder, $"detect_out_panel_{panelId}.json");

            await File.WriteAllTextAsync(inputJsonPath, JsonSerializer.Serialize(payload));

            string scriptPath = Path.Combine(_pythonScriptsPath, "detect_watermarks_batch.py");
            var psi = new ProcessStartInfo
            {
                FileName = _pythonExe,
                Arguments = $"\"{scriptPath}\" \"{inputJsonPath}\" \"{outputJsonPath}\"",
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true,
                WorkingDirectory = _pythonScriptsPath
            };

            using var process = Process.Start(psi) ?? throw new Exception("Impossibile avviare il processo Python per il watermark detection.");
            string output = await process.StandardOutput.ReadToEndAsync();
            string error = await process.StandardError.ReadToEndAsync();
            await process.WaitForExitAsync();

            _logger.LogInformation("Watermark detection output panel {PanelId}: {Output}", panelId, output);
            if (!string.IsNullOrWhiteSpace(error))
                _logger.LogWarning("Watermark detection error panel {PanelId}: {Error}", panelId, error);

            if (process.ExitCode != 0)
                throw new Exception($"Errore nello script Python (Detection panel): {error}");

            if (!File.Exists(outputJsonPath)) return;

            string resultJson = await File.ReadAllTextAsync(outputJsonPath);
            var detectionResult = JsonSerializer.Deserialize<WatermarkDetectionResponse>(resultJson);
            if (detectionResult?.Results?.Any() != true) return;

            var result = detectionResult.Results.First();
            panel.WatermarkConfidence = result.Confidence;

            string absoluteImagePath = ToAbsolutePath(panel.OriginalImagePath);
            var imageInfo = await GetImageSizeAsync(absoluteImagePath);

            bool isValidDetection =
                result.Confidence >= ConfidenceThreshold &&
                result.X.HasValue && result.Y.HasValue &&
                result.Width.HasValue && result.Height.HasValue &&
                IsValidBox(result.X.Value, result.Y.Value, result.Width.Value, result.Height.Value, imageInfo.Width, imageInfo.Height);

            if (isValidDetection)
            {
                panel.WatermarkX = result.X;
                panel.WatermarkY = result.Y;
                panel.WatermarkWidth = result.Width;
                panel.WatermarkHeight = result.Height;
                panel.WatermarkSource = WatermarkSource.AutoDetected;
                panel.IsWatermarkConfirmed = true;
                panel.IsWatermarkReviewRequired = false;
            }
            else
            {
                panel.WatermarkX = panel.WatermarkY = panel.WatermarkWidth = panel.WatermarkHeight = null;
                panel.WatermarkSource = WatermarkSource.None;
                panel.IsWatermarkConfirmed = false;
                panel.IsWatermarkReviewRequired = true;
            }

            await _db.SaveChangesAsync();
            CleanupTempFiles(inputJsonPath, outputJsonPath);
        }
    }
}