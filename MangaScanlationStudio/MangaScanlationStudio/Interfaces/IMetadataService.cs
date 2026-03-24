using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;

namespace MangaScanlationStudio.Interfaces
{
    public interface IMetadataService
    {
        // Generi (no soft delete)
        Task<NamedEntityResponse> CreateGenreAsync(CreateNamedEntityRequest request);
        Task<List<NamedEntityResponse>> GetAllGenresAsync();
        Task<NamedEntityResponse?> UpdateGenreAsync(int id, UpdateNamedEntityRequest request);

        // Autori
        Task<NamedEntityResponse> CreateAuthorAsync(CreateNamedEntityRequest request);
        Task<List<NamedEntityResponse>> GetAllAuthorsAsync();
        Task<NamedEntityResponse?> UpdateAuthorAsync(int id, UpdateNamedEntityRequest request);
        Task<bool> SoftDeleteAuthorAsync(int id);

        // Artisti
        Task<NamedEntityResponse> CreateArtistAsync(CreateNamedEntityRequest request);
        Task<List<NamedEntityResponse>> GetAllArtistsAsync();
        Task<NamedEntityResponse?> UpdateArtistAsync(int id, UpdateNamedEntityRequest request);
        Task<bool> SoftDeleteArtistAsync(int id);

        // Studios
        Task<NamedEntityResponse> CreateStudioAsync(CreateNamedEntityRequest request);
        Task<List<NamedEntityResponse>> GetAllStudiosAsync();
        Task<NamedEntityResponse?> UpdateStudioAsync(int id, UpdateNamedEntityRequest request);
        Task<bool> SoftDeleteStudioAsync(int id);
    }
}
