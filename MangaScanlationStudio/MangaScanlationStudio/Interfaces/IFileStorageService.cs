using Microsoft.AspNetCore.Http;

namespace MangaScanlationStudio.Interfaces
{
    public interface IFileStorageService
    {
        Task<string> SaveRawImageAsync(IFormFile file, string seriesTitle, int chapterNumber, int pageNumber);
        void DeleteDirectory(string relativePath);

        Task<string> SaveSeriesCoverAsync(IFormFile file, string seriesTitle);

    }
}
