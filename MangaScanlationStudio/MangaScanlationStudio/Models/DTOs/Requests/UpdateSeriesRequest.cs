using Microsoft.AspNetCore.Http;
using System.ComponentModel.DataAnnotations;
using MangaScanlationStudio.Models.Enums;

namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class UpdateSeriesRequest
    {
        [MaxLength(200)]
        public string? Title { get; set; }

        [MaxLength(1000)]
        public string? Description { get; set; }

        public SeriesStatus? Status { get; set; }

        public IFormFile? CoverImage { get; set; }

        public int? AuthorId { get; set; }
        public int? ArtistId { get; set; }
        public int? StudioId { get; set; }

        public List<int>? GenreIds { get; set; }
    }
}
