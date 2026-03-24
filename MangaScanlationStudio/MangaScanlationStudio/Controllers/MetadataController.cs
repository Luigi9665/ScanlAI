using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class MetadataController : ControllerBase
    {
        private readonly IMetadataService _metadataService;

        public MetadataController(IMetadataService metadataService)
        {
            _metadataService = metadataService;
        }

        // ================= GENRES =================
        [HttpGet("genres")]
        [AllowAnonymous]
        public async Task<IActionResult> GetGenres()
        {
            return Ok(await _metadataService.GetAllGenresAsync());
        }

        [HttpPost("genres")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> CreateGenre([FromBody] CreateNamedEntityRequest request)
        {
            try { return Ok(await _metadataService.CreateGenreAsync(request)); }
            catch (Exception ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPatch("genres/{id}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateGenre(int id, [FromBody] UpdateNamedEntityRequest request)
        {
            var updated = await _metadataService.UpdateGenreAsync(id, request);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        // ================= AUTHORS =================
        [HttpGet("authors")]
        [AllowAnonymous]
        public async Task<IActionResult> GetAuthors()
        {
            return Ok(await _metadataService.GetAllAuthorsAsync());
        }

        [HttpPost("authors")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> CreateAuthor([FromBody] CreateNamedEntityRequest request)
        {
            try { return Ok(await _metadataService.CreateAuthorAsync(request)); }
            catch (Exception ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPatch("authors/{id}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateAuthor(int id, [FromBody] UpdateNamedEntityRequest request)
        {
            var updated = await _metadataService.UpdateAuthorAsync(id, request);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        [HttpDelete("authors/{id}")]
        [Authorize(Roles = StringConstants.AdminRole)]
        public async Task<IActionResult> DeleteAuthor(int id)
        {
            var success = await _metadataService.SoftDeleteAuthorAsync(id);
            if (!success) return NotFound();
            return NoContent();
        }

        // ================= ARTISTS =================
        [HttpGet("artists")]
        [AllowAnonymous]
        public async Task<IActionResult> GetArtists()
        {
            return Ok(await _metadataService.GetAllArtistsAsync());
        }

        [HttpPost("artists")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> CreateArtist([FromBody] CreateNamedEntityRequest request)
        {
            try { return Ok(await _metadataService.CreateArtistAsync(request)); }
            catch (Exception ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPatch("artists/{id}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateArtist(int id, [FromBody] UpdateNamedEntityRequest request)
        {
            var updated = await _metadataService.UpdateArtistAsync(id, request);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        [HttpDelete("artists/{id}")]
        [Authorize(Roles = StringConstants.AdminRole)]
        public async Task<IActionResult> DeleteArtist(int id)
        {
            var success = await _metadataService.SoftDeleteArtistAsync(id);
            if (!success) return NotFound();
            return NoContent();
        }

        // ================= STUDIOS =================
        [HttpGet("studios")]
        [AllowAnonymous]
        public async Task<IActionResult> GetStudios()
        {
            return Ok(await _metadataService.GetAllStudiosAsync());
        }

        [HttpPost("studios")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> CreateStudio([FromBody] CreateNamedEntityRequest request)
        {
            try { return Ok(await _metadataService.CreateStudioAsync(request)); }
            catch (Exception ex) { return BadRequest(new { message = ex.Message }); }
        }

        [HttpPatch("studios/{id}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateStudio(int id, [FromBody] UpdateNamedEntityRequest request)
        {
            var updated = await _metadataService.UpdateStudioAsync(id, request);
            if (updated == null) return NotFound();
            return Ok(updated);
        }

        [HttpDelete("studios/{id}")]
        [Authorize(Roles = StringConstants.AdminRole)]
        public async Task<IActionResult> DeleteStudio(int id)
        {
            var success = await _metadataService.SoftDeleteStudioAsync(id);
            if (!success) return NotFound();
            return NoContent();
        }
    }
}
