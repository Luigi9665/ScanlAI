using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Services
{
    public class SeriesService : ServiceBase, ISeriesService
    {
        private readonly IFileStorageService _fileStorageService;

        public SeriesService(ApplicationDbContext context, IFileStorageService fileStorageService)
            : base(context)
        {
            _fileStorageService = fileStorageService;
        }

        public async Task<SeriesIdResponse> CreateSeriesAsync(CreateSeriesRequest request)
        {
            var exists = await _applicationDbContext.Series
                .AnyAsync(s => s.Title.ToLower() == request.Title.ToLower() && !s.IsDeleted);

            if (exists)
            {
                throw new Exception("Una serie con questo titolo esiste già."); // Usa ConflictException
            }

            var series = new Series
            {
                Title = request.Title,
                Description = request.Description ?? "",
                Status = request.Status,
                AuthorId = request.AuthorId,
                ArtistId = request.ArtistId,
                StudioId = request.StudioId,
                CreatedAt = DateTime.UtcNow
            };

            if (request.CoverImage != null && request.CoverImage.Length > 0)
            {
                series.CoverImagePath = await _fileStorageService.SaveSeriesCoverAsync(request.CoverImage, request.Title);
            }

            // Assegna i Generi se forniti
            if (request.GenreIds != null && request.GenreIds.Any())
            {
                var genres = await _applicationDbContext.Genres
                    .Where(g => request.GenreIds.Contains(g.Id))
                    .ToListAsync();
                series.Genres = genres;
            }

            await _applicationDbContext.Series.AddAsync(series);
            await SaveChangeAsync();

            return await GetSeriesByIdAsync(series.Id); // Ritorna la serie completa di Includes
        }

        public async Task<List<SeriesResponse>> GetAllSeriesAsync()
        {
            var seriesList = await _applicationDbContext.Series
                .AsNoTracking()
                .Include(s => s.Author)
                .Include(s => s.Artist)
                .Include(s => s.Studio)
                .Include(s => s.Genres)
                .Include(s => s.Chapters.Where(c => !c.IsDeleted))
                .Where(s => !s.IsDeleted)
                .OrderByDescending(s => s.CreatedAt)
                .ToListAsync();

            return seriesList.Select(MapToResponse).ToList();
        }



        public async Task<SeriesIdResponse> GetSeriesByIdAsync(int id)
        {
            var series = await _applicationDbContext.Series
                .Include(s => s.Author)
                .Include(s => s.Artist)
                .Include(s => s.Studio)
                .Include(s => s.Genres)
                .Include(s => s.Chapters.Where(c => !c.IsDeleted))
                .ThenInclude(s => s.Panels)
                .FirstOrDefaultAsync(s => s.Id == id && !s.IsDeleted);

            if (series == null)
            {
                throw new Exception("Serie non trovata."); // Usa NotFoundException
            }

            return MapToDetailedResponse(series);
        }

        public async Task<SeriesChapterInfoResponse?> GetSeriesChapterInfoAsync(int seriesId)
        {
            var series = await _applicationDbContext.Series
                .AsNoTracking()
                .Include(s => s.Chapters.Where(c => !c.IsDeleted))
                .FirstOrDefaultAsync(s => s.Id == seriesId && !s.IsDeleted);

            if (series == null) return null;

            var numbers = series.Chapters
                .Select(c => c.ChapterNumber)
                .OrderBy(n => n)
                .ToList();

            return new SeriesChapterInfoResponse
            {
                SeriesId = series.Id,
                SeriesTitle = series.Title,
                TotalChapters = numbers.Count,
                LastChapterNumber = numbers.LastOrDefault(),
                ExistingChapterNumbers = numbers
            };
        }


        public async Task<SeriesIdResponse> UpdateSeriesAsync(int id, UpdateSeriesRequest request)
        {
            var series = await _applicationDbContext.Series
                .Include(s => s.Genres)
                .FirstOrDefaultAsync(s => s.Id == id && !s.IsDeleted);

            if (series == null)
                throw new Exception("Serie non trovata.");

            if (!string.IsNullOrWhiteSpace(request.Title))
                series.Title = request.Title;

            if (request.Description != null) // Può essere stringa vuota per svuotare il campo
                series.Description = request.Description;

            if (request.Status.HasValue)
                series.Status = request.Status.Value;

            if (request.AuthorId.HasValue) series.AuthorId = request.AuthorId.Value;
            if (request.ArtistId.HasValue) series.ArtistId = request.ArtistId.Value;
            if (request.StudioId.HasValue) series.StudioId = request.StudioId.Value;

            if (request.CoverImage != null && request.CoverImage.Length > 0)
            {
                series.CoverImagePath = await _fileStorageService.SaveSeriesCoverAsync(request.CoverImage, series.Title);
            }

            // Aggiorna Generi
            if (request.GenreIds != null)
            {
                series.Genres.Clear(); // Rimuove quelli vecchi
                var newGenres = await _applicationDbContext.Genres
                    .Where(g => request.GenreIds.Contains(g.Id))
                    .ToListAsync();

                foreach (var g in newGenres)
                {
                    series.Genres.Add(g);
                }
            }

            _applicationDbContext.Series.Update(series);
            await SaveChangeAsync();

            return await GetSeriesByIdAsync(series.Id);
        }

        public async Task<bool> SoftDeleteSeriesAsync(int id)
        {
            var series = await _applicationDbContext.Series.FirstOrDefaultAsync(s => s.Id == id);
            if (series == null || series.IsDeleted)
                return false;

            series.IsDeleted = true;
            _applicationDbContext.Series.Update(series);
            return await SaveChangeAsync();
        }

        private SeriesIdResponse MapToDetailedResponse(Series series)
        {
            return new SeriesIdResponse
            {
                Id = series.Id,
                Title = series.Title,
                Description = series.Description,
                Status = series.Status,
                CoverImagePath = series.CoverImagePath,
                CreatedAt = series.CreatedAt,
                TotalChapters = series.Chapters?.Count ?? 0,
                AuthorId = series.AuthorId,
                AuthorName = series.Author?.Name,
                ArtistId = series.ArtistId,
                ArtistName = series.Artist?.Name,
                StudioId = series.StudioId,
                StudioName = series.Studio?.Name,
                Genres = series.Genres?.Select(g => g.Name).ToList() ?? new List<string>(),

                // Mappiamo i capitoli per la vista admin (ignorando quelli eliminati)
                Chapters = series.Chapters?.Where(c => !c.IsDeleted).Select(c => new ChapterItemDto
                {
                    Id = c.Id,
                    ChapterNumber = c.ChapterNumber,
                    Status = c.Status.ToString(), // Converte l'enum in stringa (es: "Uploaded", "Published")
                    CreatedAt = c.CreatedAt,
                    TotalPanels = c.Panels?.Count ?? 0 // Assicurati di includere Panels se ti serve il conteggio
                }).ToList() ?? new List<ChapterItemDto>()
            };
        }

        private SeriesResponse MapToResponse(Series series)
        {
            return new SeriesResponse
            {
                Id = series.Id,
                Title = series.Title,
                Description = series.Description,
                Status = series.Status,
                CoverImagePath = series.CoverImagePath,
                CreatedAt = series.CreatedAt,
                TotalChapters = series.Chapters?.Count ?? 0,
                AuthorId = series.AuthorId,
                AuthorName = series.Author?.Name,
                ArtistId = series.ArtistId,
                ArtistName = series.Artist?.Name,
                StudioId = series.StudioId,
                StudioName = series.Studio?.Name,
                Genres = series.Genres?.Select(g => g.Name).ToList() ?? new List<string>()
            };
        }
    }
}
