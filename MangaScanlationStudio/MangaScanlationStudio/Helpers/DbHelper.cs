using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using MangaScanlationStudio.Models.Entity; // Usa il tuo namespace!
using MangaScanlationStudio.Exceptions;
using MangaScanlationStudio.Helpers;

namespace MangaScanlationStudio.Helpers
{
    public class DbHelper
    {
        // Metodo per l'inizializzazione del database
        public static async Task InitializeDatabaseAsync<T>(WebApplication app) where T : DbContext
        {
            try
            {
                IServiceProvider services = app.Services;

                await RunMigrationAsync<T>(services);
                await SeedRoles(services);
                await SeedAdmin(services);
                await SeedGenres<T>(services);

            }
            catch
            {
                throw;
            }
        }

        // Metodo per eseguire le migrazioni automaticamente
        private static async Task RunMigrationAsync<T>(IServiceProvider services) where T : DbContext
        {
            try
            {
                using var scope = services.CreateAsyncScope();
                var dbContext = scope.ServiceProvider.GetRequiredService<T>();

                // Questo comando lancia l'Update-Database al posto tuo quando fai Play!
                await dbContext.Database.MigrateAsync();
            }
            catch
            {
                throw;
            }
        }

        // Metodo per il seeding dei ruoli
        private static async Task SeedRoles(IServiceProvider services)
        {
            try
            {
                using var scope = services.CreateAsyncScope();
                RoleManager<IdentityRole> roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();

                string[] roleNames = { StringConstants.AdminRole, StringConstants.EditorRole, StringConstants.UserRole };

                foreach (var roleName in roleNames)
                {
                    var roleExists = await roleManager.RoleExistsAsync(roleName);
                    if (!roleExists)
                    {
                        var role = new IdentityRole(roleName);
                        var result = await roleManager.CreateAsync(role);
                        if (!result.Succeeded)
                        {
                            throw new DbInizializationException($"Errore durante la creazione del ruolo {roleName}");
                        }
                    }
                }
            }
            catch
            {
                throw;
            }
        }


        // Metodo per il seeding dell'admin
        private static async Task SeedAdmin(IServiceProvider services)
        {
            try
            {
                using var scope = services.CreateAsyncScope();
                UserManager<ApplicationUser> userManager = scope.ServiceProvider.GetRequiredService<UserManager<ApplicationUser>>();

                ApplicationUser? existingSuperAdmin = await userManager.FindByEmailAsync(StringConstants.AdminEmail);

                if (existingSuperAdmin == null)
                {
                    ApplicationUser Admin = new ApplicationUser()
                    {
                        Name = "Luigi",
                        LastName = "Ventriglia",
                        Email = StringConstants.AdminEmail,
                        UserName = "EternalGod",
                        IsDeleted = false,
                        EmailConfirmed = true
                    };

                    IdentityResult userCreated = await userManager.CreateAsync(Admin, StringConstants.AdminDefaultPassword);

                    if (!userCreated.Succeeded)
                    {
                        throw new DbInizializationException("Errore durante la creazione dell'utente Admin");
                    }

                    IdentityResult roleAssigned = await userManager.AddToRoleAsync(Admin, StringConstants.AdminRole);

                    if (!roleAssigned.Succeeded)
                    {
                        await userManager.DeleteAsync(Admin);
                        throw new DbInizializationException("Errore durante l'assegnamento del ruolo all'utente");
                    }
                }
            }
            catch
            {
                throw;
            }
        }

        private static async Task SeedGenres<T>(IServiceProvider services) where T : DbContext
        {
            try
            {
                using var scope = services.CreateAsyncScope();
                // Assicurati che T sia castabile ad ApplicationDbContext per accedere ai DbSet
                var context = scope.ServiceProvider.GetRequiredService<T>() as ApplicationDbContext;

                if (context == null) return;

                // Lista dei generi più comuni nei Manhwa/Manga
                var standardGenres = new List<string>
                {
                    "Action",
                    "Adventure",
                    "Comedy",
                    "Drama",
                    "Fantasy",
                    "Romance",
                    "Sci-Fi",
                    "Slice of Life",
                    "Sports",
                    "Historical",
                    "Horror",
                    "Mystery",
                    "Psychological",
                    "Thriller",
                    "Martial Arts",
                    "School Life",
                    "Supernatural",
                    "Tragedy",
                    "Isekai",
                    "Reincarnation",
                    "System",
                    "Magic",
                    "Demons",
                    "Monsters",
                    "Dungeons",
                    "Tower",
                    "Murim",
                    "Returner"
                };

                bool changesMade = false;

                foreach (var genreName in standardGenres)
                {
                    // Controllo se il genere esiste già nel database
                    bool exists = await context.Genres.AnyAsync(g => g.Name == genreName);

                    if (!exists)
                    {
                        await context.Genres.AddAsync(new Genre { Name = genreName });
                        changesMade = true;
                    }
                }

                // Salva le modifiche solo se abbiamo aggiunto nuovi generi
                if (changesMade)
                {
                    await context.SaveChangesAsync();
                }
            }
            catch
            {
                throw;
            }
        }

    }
}
