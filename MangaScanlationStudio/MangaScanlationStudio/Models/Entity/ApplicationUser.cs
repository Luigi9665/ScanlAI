using Microsoft.AspNetCore.Identity;
using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class ApplicationUser : IdentityUser
    {
        [MaxLength(50)]
        public string Name { get; set; } = null!;

        [MaxLength(50)]
        public string LastName { get; set; } = null!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public bool IsDeleted { get; set; } = false;

        // Se un giorno vorrai aggiungere "i progetti di questo utente", lo farai qui
    }
}
