using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = StringConstants.AdminRole)]
    public class UsersController : ControllerBase
    {
        private readonly IUserService _userService;

        public UsersController(IUserService userService)
        {
            _userService = userService;
        }

        [HttpGet]
        public async Task<IActionResult> GetUsers([FromQuery] int page = 1, [FromQuery] int pageSize = 50)
        {
            if (page < 1) page = 1;
            if (pageSize < 1 || pageSize > 100) pageSize = 50;

            var result = await _userService.GetUsersPagedAsync(page, pageSize);
            return Ok(result);
        }

        [HttpPatch("{id}/role")]
        public async Task<IActionResult> UpdateRole(string id, [FromBody] UpdateRoleDto request)
        {
            if (string.IsNullOrWhiteSpace(request.Role)) return BadRequest("Ruolo non valido.");

            var success = await _userService.UpdateUserRoleAsync(id, request.Role);
            if (!success) return NotFound("Utente non trovato o aggiornamento fallito.");

            return NoContent(); // 204
        }

        [HttpPatch("{id}/block")]
        public async Task<IActionResult> ToggleBlock(string id, [FromBody] UpdateBlockDto request)
        {
            var success = await _userService.ToggleUserBlockStatusAsync(id, request.IsBlocked);
            if (!success) return NotFound("Utente non trovato.");

            return NoContent(); // 204
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteUser(string id)
        {
            try
            {
                var currentAdminId = User.FindFirstValue(ClaimTypes.NameIdentifier);
                var success = await _userService.DeleteUserAsync(id, currentAdminId!);

                if (!success) return NotFound("Utente non trovato.");
                return NoContent(); // 204
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }
    }
}
