using MangaScanlationStudio.Interfaces.Sources;

namespace MangaScanlationStudio.Services.Sources
{
    public class ImageStorageService : IImageStorageService
    {
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<ImageStorageService> _logger;
        private readonly string _basePath;

        public ImageStorageService(
            IHttpClientFactory httpClientFactory,
            ILogger<ImageStorageService> logger,
            IConfiguration configuration)
        {
            _httpClientFactory = httpClientFactory;
            _logger = logger;
            _basePath = configuration["Storage:BasePath"] ?? "wwwroot/uploads";
        }

        public async Task<string> SaveImageFromUrlAsync(
            string imageUrl,
            string subfolder,
            string? fileName = null,
            CancellationToken ct = default)
        {
            var client = _httpClientFactory.CreateClient("ImageDownloadClient");

            try
            {
                var response = await client.GetAsync(imageUrl, ct);
                response.EnsureSuccessStatusCode();

                var ext = Path.GetExtension(new Uri(imageUrl).AbsolutePath);
                if (string.IsNullOrEmpty(ext)) ext = ".jpg";

                var finalFileName = fileName ?? $"{Guid.NewGuid()}{ext}";
                var folder = Path.Combine(_basePath, subfolder);
                Directory.CreateDirectory(folder);

                var fullPath = Path.Combine(folder, finalFileName);

                await using var fs = File.Create(fullPath);
                await response.Content.CopyToAsync(fs, ct);

                // ritorna path relativo web (es. /uploads/chapters/xxx.jpg)
                return $"/uploads/{subfolder}/{finalFileName}";
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore nel download immagine: {Url}", imageUrl);
                throw;
            }
        }

        public async Task<string> SaveCoverAsync(
            string imageUrl,
            string mangaDexId,
            CancellationToken ct = default)
        {
            var ext = Path.GetExtension(new Uri(imageUrl).AbsolutePath);
            if (string.IsNullOrEmpty(ext)) ext = ".jpg";

            var fileName = $"cover_{mangaDexId}{ext}";
            return await SaveImageFromUrlAsync(imageUrl, "covers", fileName, ct);
        }
    }
}
