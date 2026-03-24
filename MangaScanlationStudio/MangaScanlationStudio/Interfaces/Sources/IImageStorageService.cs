namespace MangaScanlationStudio.Interfaces.Sources
{
    public interface IImageStorageService
    {
        // Scarica un'immagine da URL e la salva in locale, ritorna il path relativo
        Task<string> SaveImageFromUrlAsync(
            string imageUrl,
            string subfolder,
            string? fileName = null,
            CancellationToken ct = default);

        // Scarica cover di una serie
        Task<string> SaveCoverAsync(
            string imageUrl,
            string mangaDexId,
            CancellationToken ct = default);
    }
}
