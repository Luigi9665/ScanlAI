using Microsoft.AspNetCore.Http;
using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class CreateChapterRequest
    {
        [Required]
        public int SeriesId { get; set; }

        [Required]
        public int ChapterNumber { get; set; }

        [Required]
        public List<IFormFile> RawImages { get; set; } = new List<IFormFile>();
    }
}
