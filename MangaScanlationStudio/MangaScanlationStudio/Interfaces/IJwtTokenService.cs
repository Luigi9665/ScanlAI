using MangaScanlationStudio.Models.Entity;

namespace MangaScanlationStudio.Interfaces
{
    public interface IJwtTokenService
    {
        string GenerateAccessToken(ApplicationUser user, IList<string> roles);
    }
}
