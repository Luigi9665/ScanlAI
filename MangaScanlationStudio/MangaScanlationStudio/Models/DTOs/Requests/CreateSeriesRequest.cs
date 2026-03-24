using Microsoft.AspNetCore.Http;
using System.ComponentModel.DataAnnotations;
using MangaScanlationStudio.Models.Enums;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class CreateSeriesRequest
    {
        [Required]
        [MaxLength(200)]
        public string Title { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? Description { get; set; }

        public SeriesStatus Status { get; set; } = SeriesStatus.Ongoing;

        public IFormFile? CoverImage { get; set; }

        // FK opzionali
        public int? AuthorId { get; set; }
        public int? ArtistId { get; set; }
        public int? StudioId { get; set; }

        // Lista di ID dei generi
        public List<int>? GenreIds { get; set; }
    }
}
