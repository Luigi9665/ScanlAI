using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Responses;
using MangaScanlationStudio.Models.Entity; // Modifica con il tuo namespace
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace MangaScanlationStudio.Services
{
    public class UserService : IUserService
    {
        private readonly UserManager<ApplicationUser> _userManager;

        public UserService(UserManager<ApplicationUser> userManager)
        {
            _userManager = userManager;
        }

        public async Task<PagedResultDto<AppUserDto>> GetUsersPagedAsync(int page, int pageSize)
        {
            var query = _userManager.Users.AsQueryable();
            int totalItems = await query.CountAsync();

            var users = await query
                .OrderBy(u => u.UserName)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            var userDtos = new List<AppUserDto>();

            foreach (var user in users)
            {
                // Identity gestisce i ruoli tramite chiamate asincrone
                var roles = await _userManager.GetRolesAsync(user);

                userDtos.Add(new AppUserDto
                {
                    Id = user.Id,
                    // Se hai una property Nome/Cognome, usala, altrimenti usa UserName
                    Name = user.UserName ?? "Sconosciuto",
                    Email = user.Email ?? "",
                    Role = roles.FirstOrDefault() ?? "User",
                    // LockoutEnd nel futuro significa che l'utente è bloccato
                    IsBlocked = user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTimeOffset.UtcNow
                });
            }

            return new PagedResultDto<AppUserDto>
            {
                Items = userDtos,
                Page = page,
                PageSize = pageSize,
                TotalItems = totalItems
            };
        }

        public async Task<bool> UpdateUserRoleAsync(string userId, string newRole)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            var currentRoles = await _userManager.GetRolesAsync(user);
            await _userManager.RemoveFromRolesAsync(user, currentRoles);

            var result = await _userManager.AddToRoleAsync(user, newRole);
            return result.Succeeded;
        }

        public async Task<bool> ToggleUserBlockStatusAsync(string userId, bool isBlocked)
        {
            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            // Se deve essere bloccato, settiamo la data di fine blocco fra 100 anni.
            // Se sbloccato, la settiamo a null (o nel passato).
            var endDate = isBlocked ? DateTimeOffset.MaxValue : (DateTimeOffset?)null;
            var result = await _userManager.SetLockoutEndDateAsync(user, endDate);

            return result.Succeeded;
        }

        public async Task<bool> DeleteUserAsync(string userId, string currentAdminId)
        {
            if (userId == currentAdminId)
                throw new InvalidOperationException("Un Admin non può auto-eliminarsi.");

            var user = await _userManager.FindByIdAsync(userId);
            if (user == null) return false;

            var result = await _userManager.DeleteAsync(user);
            return result.Succeeded;
        }
    }
}
