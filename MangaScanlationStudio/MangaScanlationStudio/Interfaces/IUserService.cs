using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;

namespace MangaScanlationStudio.Interfaces
{
    public interface IUserService
    {
        Task<PagedResultDto<AppUserDto>> GetUsersPagedAsync(int page, int pageSize);
        Task<bool> UpdateUserRoleAsync(string userId, string newRole);
        Task<bool> ToggleUserBlockStatusAsync(string userId, bool isBlocked);
        Task<bool> DeleteUserAsync(string userId, string currentAdminId);
    }
}
