using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Services
{
    public class MetadataService : ServiceBase, IMetadataService
    {
        public MetadataService(ApplicationDbContext context) : base(context)
        {
        }

        // ========================== GENRES ==========================
        public async Task<NamedEntityResponse> CreateGenreAsync(CreateNamedEntityRequest request)
        {
            var exists = await _applicationDbContext.Genres
                .AnyAsync(g => g.Name.ToLower() == request.Name.ToLower());
            if (exists) throw new Exception("Genere già esistente.");

            var genre = new Genre { Name = request.Name };
            await _applicationDbContext.Genres.AddAsync(genre);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = genre.Id, Name = genre.Name };
        }

        public async Task<List<NamedEntityResponse>> GetAllGenresAsync()
        {
            return await _applicationDbContext.Genres
                .OrderBy(g => g.Name)
                .Select(g => new NamedEntityResponse { Id = g.Id, Name = g.Name })
                .ToListAsync();
        }

        public async Task<NamedEntityResponse?> UpdateGenreAsync(int id, UpdateNamedEntityRequest request)
        {
            var genre = await _applicationDbContext.Genres.FindAsync(id);
            if (genre == null) return null;

            var exists = await _applicationDbContext.Genres
                .AnyAsync(g => g.Id != id && g.Name.ToLower() == request.Name.ToLower());
            if (exists) throw new Exception("Esiste già un genere con questo nome.");

            genre.Name = request.Name;
            _applicationDbContext.Genres.Update(genre);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = genre.Id, Name = genre.Name };
        }

        // ========================== AUTHORS ==========================
        public async Task<NamedEntityResponse> CreateAuthorAsync(CreateNamedEntityRequest request)
        {
            var exists = await _applicationDbContext.Authors
                .AnyAsync(a => a.Name.ToLower() == request.Name.ToLower() && !a.IsDeleted);
            if (exists) throw new Exception("Autore già esistente.");

            var author = new Author { Name = request.Name };
            await _applicationDbContext.Authors.AddAsync(author);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = author.Id, Name = author.Name };
        }

        public async Task<List<NamedEntityResponse>> GetAllAuthorsAsync()
        {
            return await _applicationDbContext.Authors
                .Where(a => !a.IsDeleted)
                .OrderBy(a => a.Name)
                .Select(a => new NamedEntityResponse { Id = a.Id, Name = a.Name })
                .ToListAsync();
        }

        public async Task<NamedEntityResponse?> UpdateAuthorAsync(int id, UpdateNamedEntityRequest request)
        {
            var author = await _applicationDbContext.Authors.FindAsync(id);
            if (author == null || author.IsDeleted) return null;

            var exists = await _applicationDbContext.Authors
                .AnyAsync(a => a.Id != id && !a.IsDeleted && a.Name.ToLower() == request.Name.ToLower());
            if (exists) throw new Exception("Esiste già un autore con questo nome.");

            author.Name = request.Name;
            _applicationDbContext.Authors.Update(author);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = author.Id, Name = author.Name };
        }

        public async Task<bool> SoftDeleteAuthorAsync(int id)
        {
            var author = await _applicationDbContext.Authors.FindAsync(id);
            if (author == null || author.IsDeleted) return false;

            author.IsDeleted = true;
            _applicationDbContext.Authors.Update(author);
            return await SaveChangeAsync();
        }

        // ========================== ARTISTS ==========================
        public async Task<NamedEntityResponse> CreateArtistAsync(CreateNamedEntityRequest request)
        {
            var exists = await _applicationDbContext.Artists
                .AnyAsync(a => a.Name.ToLower() == request.Name.ToLower() && !a.IsDeleted);
            if (exists) throw new Exception("Artista già esistente.");

            var artist = new Artist { Name = request.Name };
            await _applicationDbContext.Artists.AddAsync(artist);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = artist.Id, Name = artist.Name };
        }

        public async Task<List<NamedEntityResponse>> GetAllArtistsAsync()
        {
            return await _applicationDbContext.Artists
                .Where(a => !a.IsDeleted)
                .OrderBy(a => a.Name)
                .Select(a => new NamedEntityResponse { Id = a.Id, Name = a.Name })
                .ToListAsync();
        }

        public async Task<NamedEntityResponse?> UpdateArtistAsync(int id, UpdateNamedEntityRequest request)
        {
            var artist = await _applicationDbContext.Artists.FindAsync(id);
            if (artist == null || artist.IsDeleted) return null;

            var exists = await _applicationDbContext.Artists
                .AnyAsync(a => a.Id != id && !a.IsDeleted && a.Name.ToLower() == request.Name.ToLower());
            if (exists) throw new Exception("Esiste già un artista con questo nome.");

            artist.Name = request.Name;
            _applicationDbContext.Artists.Update(artist);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = artist.Id, Name = artist.Name };
        }

        public async Task<bool> SoftDeleteArtistAsync(int id)
        {
            var artist = await _applicationDbContext.Artists.FindAsync(id);
            if (artist == null || artist.IsDeleted) return false;

            artist.IsDeleted = true;
            _applicationDbContext.Artists.Update(artist);
            return await SaveChangeAsync();
        }

        // ========================== STUDIOS ==========================
        public async Task<NamedEntityResponse> CreateStudioAsync(CreateNamedEntityRequest request)
        {
            var exists = await _applicationDbContext.Studios
                .AnyAsync(s => s.Name.ToLower() == request.Name.ToLower() && !s.IsDeleted);
            if (exists) throw new Exception("Studio già esistente.");

            var studio = new Studio { Name = request.Name };
            await _applicationDbContext.Studios.AddAsync(studio);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = studio.Id, Name = studio.Name };
        }

        public async Task<List<NamedEntityResponse>> GetAllStudiosAsync()
        {
            return await _applicationDbContext.Studios
                .Where(s => !s.IsDeleted)
                .OrderBy(s => s.Name)
                .Select(s => new NamedEntityResponse { Id = s.Id, Name = s.Name })
                .ToListAsync();
        }

        public async Task<NamedEntityResponse?> UpdateStudioAsync(int id, UpdateNamedEntityRequest request)
        {
            var studio = await _applicationDbContext.Studios.FindAsync(id);
            if (studio == null || studio.IsDeleted) return null;

            var exists = await _applicationDbContext.Studios
                .AnyAsync(s => s.Id != id && !s.IsDeleted && s.Name.ToLower() == request.Name.ToLower());
            if (exists) throw new Exception("Esiste già uno studio con questo nome.");

            studio.Name = request.Name;
            _applicationDbContext.Studios.Update(studio);
            await SaveChangeAsync();

            return new NamedEntityResponse { Id = studio.Id, Name = studio.Name };
        }

        public async Task<bool> SoftDeleteStudioAsync(int id)
        {
            var studio = await _applicationDbContext.Studios.FindAsync(id);
            if (studio == null || studio.IsDeleted) return false;

            studio.IsDeleted = true;
            _applicationDbContext.Studios.Update(studio);
            return await SaveChangeAsync();
        }
    }
}
