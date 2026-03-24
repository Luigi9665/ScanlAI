using MangaScanlationStudio.Models.Entity;
using Serilog;

namespace MangaScanlationStudio.Services
{
    public abstract class ServiceBase
    {
        // Lo rendiamo 'protected' così tutte le classi figlie possono usarlo
        protected readonly ApplicationDbContext _applicationDbContext;

        public ServiceBase(ApplicationDbContext applicationDbContext)
        {
            _applicationDbContext = applicationDbContext;
        }

        /// <summary>
        /// Salva i cambiamenti nel database in modo asincrono.
        /// Ritorna true se almeno un record è stato modificato.
        /// </summary>
        protected async Task<bool> SaveChangeAsync()
        {
            bool result = false;

            try
            {
                result = await _applicationDbContext.SaveChangesAsync() > 0;
            }
            catch (Exception ex)
            {
                // Un Fatal qui va bene se consideri che un fallimento al DB blocca l'operazione, 
                // ma attenzione: Log.CloseAndFlushAsync() spegne il logger per tutta l'app!
                // Generalmente in un'API web non vuoi chiudere il logger per una singola eccezione DB.
                Log.Error(ex, "Errore critico durante il salvataggio sul database.");

                throw new Exception("Errore interno durante il salvataggio dei dati sul database.");
            }

            return result;
        }
    }
}
