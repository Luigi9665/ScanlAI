using MangaScanlationStudio.Models.DTOs.Sources;

namespace MangaScanlationStudio.Interfaces.Sources
{
    public interface ISeriesImportService
    {
        // Collega una serie esistente nel DB a un ID MangaDex
        Task LinkSeriesAsync(LinkSeriesToMangaDexRequest request, CancellationToken ct = default);

        // Importa/aggiorna metadati (titolo, descrizione, cover, autore, generi) da MangaDex nel DB
        Task ImportSeriesMetadataAsync(ImportSeriesMetadataRequest request, CancellationToken ct = default);

        // Importa un capitolo completo (scarica tutte le pagine, crea Chapter + Panels nel DB)
        Task<ImportChapterResponse> ImportChapterAsync(ImportChapterRequest request, CancellationToken ct = default);
    }
}
