using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Services
{
    public class GlossaryService : ServiceBase, IGlossaryService
    {
        public GlossaryService(ApplicationDbContext context) : base(context)
        {
        }

        public async Task<List<GlossaryTermDto>> GetGlossaryBySeriesAsync(int seriesId)
        {
            var terms = await _applicationDbContext.GlossaryTerms
                .Where(g => g.SeriesId == seriesId)
                .OrderBy(g => g.EnglishTerm) // Ordine alfabetico per comodità di lettura
                .Select(g => new GlossaryTermDto
                {
                    Id = g.Id,
                    EnglishTerm = g.EnglishTerm,
                    ItalianTranslation = g.ItalianTranslation,
                    SeriesId = g.SeriesId,
                    AddedAt = g.AddedAt
                })
                .ToListAsync();

            return terms;
        }

        public async Task<GlossaryTermDto> AddTermAsync(CreateGlossaryTermRequest request)
        {
            // Controlla se il termine esiste già per questa serie
            bool exists = await _applicationDbContext.GlossaryTerms
                .AnyAsync(g => g.SeriesId == request.SeriesId && g.EnglishTerm.ToLower() == request.EnglishTerm.ToLower());

            if (exists)
                throw new Exception($"Il termine '{request.EnglishTerm}' esiste già per questa serie.");

            var term = new GlossaryTerm
            {
                EnglishTerm = request.EnglishTerm.ToLower(), // Salviamo in minuscolo per facilitare il replace successivo
                ItalianTranslation = request.ItalianTranslation,
                SeriesId = request.SeriesId,
                AddedAt = DateTime.UtcNow
            };

            await _applicationDbContext.GlossaryTerms.AddAsync(term);
            await SaveChangeAsync();

            return new GlossaryTermDto
            {
                Id = term.Id,
                EnglishTerm = term.EnglishTerm,
                ItalianTranslation = term.ItalianTranslation,
                SeriesId = term.SeriesId,
                AddedAt = term.AddedAt
            };
        }

        public async Task<GlossaryTermDto?> UpdateTermAsync(int termId, CreateGlossaryTermRequest request)
        {
            var term = await _applicationDbContext.GlossaryTerms.FindAsync(termId);
            if (term == null) return null;

            term.EnglishTerm = request.EnglishTerm.ToLower();
            term.ItalianTranslation = request.ItalianTranslation;
            // Di solito non si cambia la serie di un termine, ma in caso lo si volesse permettere:
            term.SeriesId = request.SeriesId;

            await SaveChangeAsync();

            return new GlossaryTermDto
            {
                Id = term.Id,
                EnglishTerm = term.EnglishTerm,
                ItalianTranslation = term.ItalianTranslation,
                SeriesId = term.SeriesId,
                AddedAt = term.AddedAt
            };
        }

        public async Task<bool> DeleteTermAsync(int termId)
        {
            var term = await _applicationDbContext.GlossaryTerms.FindAsync(termId);
            if (term == null) return false;

            _applicationDbContext.GlossaryTerms.Remove(term);
            await SaveChangeAsync();

            return true;
        }
    }
}
