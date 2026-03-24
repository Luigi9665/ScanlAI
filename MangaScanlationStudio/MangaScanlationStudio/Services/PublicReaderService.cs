using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Services
{
    public class PublicReaderService : ServiceBase, IPublicReaderService
    {
        public PublicReaderService(ApplicationDbContext context) : base(context)
        {
        }

        public async Task<PagedResultDto<PublicSeriesUpdateDto>> GetLatestUpdatesAsync(int page = 1, int pageSize = 20)
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 20;
            if (pageSize > 50) pageSize = 50;

            // 1. Definiamo la query base: Serie che hanno almeno un capitolo pubblicato
            var query = _applicationDbContext.Series
                .AsNoTracking()
                .Where(s => !s.IsDeleted && s.Chapters.Any(c => c.Status == ChapterStatus.Published));

            // 2. Contiamo il totale delle serie che hanno aggiornamenti
            var totalItems = await query.CountAsync();

            // 3. Estraiamo la porzione richiesta, ordinata in base alla data dell'ultimo capitolo
            var items = await query
                .Select(s => new PublicSeriesUpdateDto
                {
                    Id = s.Id,
                    Title = s.Title,
                    CoverImagePath = s.CoverImagePath,
                    // Per ogni serie, prendiamo gli ultimi 2 capitoli rilasciati
                    LatestChapters = s.Chapters
                        .Where(c => c.Status == ChapterStatus.Published)
                        .OrderByDescending(c => c.ChapterNumber)
                        .Take(2)
                        .Select(c => new PublicChapterSummaryDto
                        {
                            Id = c.Id,
                            ChapterNumber = c.ChapterNumber,
                            CreatedAt = c.CreatedAt
                        })
                        .ToList()
                })
                // L'ordinamento avviene sul server per l'intero set, mettendo in cima chi ha il capitolo più recente
                .OrderByDescending(s => s.LatestChapters.Max(c => c.CreatedAt))
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return new PagedResultDto<PublicSeriesUpdateDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalItems = totalItems
            };
        }


        public async Task<PublicSeriesDetailsDto?> GetSeriesDetailsAsync(int seriesId)
        {
            var series = await _applicationDbContext.Series
                .AsNoTracking()
                // .Include(s => s.Genres) // <-- Opzionale: EF Core lo gestisce in automatico grazie al .Select()
                .Where(s => s.Id == seriesId && !s.IsDeleted)
                .Select(s => new PublicSeriesDetailsDto
                {
                    Id = s.Id,
                    Title = s.Title,
                    Description = s.Description,
                    CoverImagePath = s.CoverImagePath,
                    Status = s.Status.ToString(),

                    // Mappatura dei nuovi campi
                    Author = s.Author != null ? s.Author.Name : null,
                    Artist = s.Artist != null ? s.Artist.Name : null,
                    Studio = s.Studio != null ? s.Studio.Name : null,

                    Genres = s.Genres.Select(g => g.Name).ToList(),
                    Chapters = s.Chapters
                        .Where(c => c.Status == ChapterStatus.Published && !c.IsDeleted)
                        .OrderByDescending(c => c.ChapterNumber) // L'utente di solito vuole leggere subito l'ultimo
                        .Select(c => new PublicChapterSummaryDto
                        {
                            Id = c.Id,
                            ChapterNumber = c.ChapterNumber,
                            CreatedAt = c.CreatedAt
                        })
                        .ToList()
                })
                .FirstOrDefaultAsync();

            return series;
        }


        public async Task<PublicReaderDto?> GetChapterForReadingAsync(int chapterId)
        {
            var chapter = await _applicationDbContext.Chapters
                .AsNoTracking()
                .Include(c => c.Series)
                .Include(c => c.Panels)
                .FirstOrDefaultAsync(c => c.Id == chapterId && c.Status == ChapterStatus.Published && !c.IsDeleted);

            if (chapter == null) return null;

            return new PublicReaderDto
            {
                ChapterId = chapter.Id,
                ChapterNumber = chapter.ChapterNumber,
                SeriesId = chapter.SeriesId, // <-- AGGIUNTO QUESTO
                SeriesTitle = chapter.Series.Title,
                Pages = chapter.Panels
                    .Where(p => !string.IsNullOrEmpty(p.TranslatedImagePath))
                    .OrderBy(p => p.PageNumber)
                    .Select(p => p.TranslatedImagePath!)
                    .ToList()
            };
        }


        public async Task<PagedResultDto<PublicSeriesListItemDto>> SearchSeriesAsync(SeriesSearchParamsDto search)
        {
            // 1. Validazione base dei parametri di paginazione
            if (search.Page < 1) search.Page = 1;
            if (search.PageSize < 1) search.PageSize = 20;
            if (search.PageSize > 50) search.PageSize = 50;

            // 2. Query Base: Serie non eliminate
            var query = _applicationDbContext.Series
                .AsNoTracking()
                .Include(s => s.Genres)
                .Where(s => !s.IsDeleted);

            // 3. Filtro per Titolo (Case Insensitive implicito nella maggior parte dei DB relazionali moderni)
            if (!string.IsNullOrWhiteSpace(search.Title))
            {
                var normalizedTitle = search.Title.Trim();
                query = query.Where(s => s.Title.Contains(normalizedTitle));
            }

            // 4. Filtro per Status (Se fornito)
            if (!string.IsNullOrWhiteSpace(search.Status) &&
                Enum.TryParse<SeriesStatus>(search.Status, true, out var parsedStatus))
            {
                query = query.Where(s => s.Status == parsedStatus);
            }

            // 5. Filtro per Generi (deve contenere almeno uno dei generi cercati)
            if (search.Genres != null && search.Genres.Any())
            {
                query = query.Where(s =>
                    s.Genres.Any(g => search.Genres.Contains(g.Name)));
            }

            // 6. Contiamo il totale dei risultati (per la paginazione) PRIMA del Take/Skip
            var totalItems = await query.CountAsync();

            // 7. Estrazione, Ordinamento e Paginazione
            var items = await query
                .OrderBy(s => s.Title) // Oppure puoi ordinare per CreatedAt, o passarlo come parametro
                .Skip((search.Page - 1) * search.PageSize)
                .Take(search.PageSize)
                .Select(s => new PublicSeriesListItemDto
                {
                    Id = s.Id,
                    Title = s.Title,
                    CoverImagePath = s.CoverImagePath,
                    Status = s.Status.ToString(),
                    Genres = s.Genres.Select(g => g.Name).ToList(),

                    // Contiamo quanti capitoli di questa serie sono attualmente accessibili al pubblico
                    PublishedChaptersCount = s.Chapters.Count(c => c.Status == ChapterStatus.Published && !c.IsDeleted)
                })
                .ToListAsync();

            return new PagedResultDto<PublicSeriesListItemDto>
            {
                Items = items,
                Page = search.Page,
                PageSize = search.PageSize,
                TotalItems = totalItems
            };
        }

    }
}
