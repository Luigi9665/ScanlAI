using MangaScanlationStudio.Interfaces;
using Microsoft.AspNetCore.Http;

namespace MangaScanlationStudio.Services
{
    public class FileStorageService : IFileStorageService
    {
        private readonly IWebHostEnvironment _env;

        public FileStorageService(IWebHostEnvironment env)
        {
            _env = env ?? throw new ArgumentNullException(nameof(env));
        }

        public async Task<string> SaveRawImageAsync(IFormFile file, string seriesTitle, int chapterNumber, int pageNumber)
        {
            // Pulisce il titolo per creare una cartella sicura (es: "Solo Leveling" -> "SoloLeveling")
            string safeSeriesTitle = string.Join("_", seriesTitle.Split(Path.GetInvalidFileNameChars())).Replace(" ", "");

            // Cartella: wwwroot/uploads/SeriesName/Chapter_3/
            var uploadsFolder = Path.Combine(_env.WebRootPath, "uploads", safeSeriesTitle, $"Chapter_{chapterNumber}");

            if (!Directory.Exists(uploadsFolder))
                Directory.CreateDirectory(uploadsFolder);

            // Mantiene l'estensione originale (es. .jpg, .png)
            var extension = Path.GetExtension(file.FileName);
            var fileName = $"{pageNumber.ToString("D3")}{extension}"; // Es: 001.jpg, 002.jpg

            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            // Ritorna il path relativo per il DB
            return $"/uploads/{safeSeriesTitle}/Chapter_{chapterNumber}/{fileName}";
        }

        public void DeleteDirectory(string relativePath)
        {
            // Implementazione per eliminare cartelle se serve
        }

        public async Task<string> SaveSeriesCoverAsync(IFormFile file, string seriesTitle)
        {
            if (_env.WebRootPath == null)
            {
                // Imposta un default (di solito succede solo se l'hosting non è configurato)
                _env.WebRootPath = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot");
            }

            string safeSeriesTitle = string.Join("_", seriesTitle.Split(Path.GetInvalidFileNameChars())).Replace(" ", "");

            // Cartella: wwwroot/uploads/SeriesName/
            var uploadsFolder = Path.Combine(_env.WebRootPath, "uploads", safeSeriesTitle);

            if (!Directory.Exists(uploadsFolder))
                Directory.CreateDirectory(uploadsFolder);

            var extension = Path.GetExtension(file.FileName);
            var fileName = $"cover{extension}"; // La chiamiamo sempre cover.jpg/png

            var filePath = Path.Combine(uploadsFolder, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            return $"/uploads/{safeSeriesTitle}/{fileName}";
        }

    }
}
