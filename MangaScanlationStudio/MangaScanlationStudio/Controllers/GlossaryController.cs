using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MangaScanlationStudio.Helpers;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
    public class GlossaryController : ControllerBase
    {
        private readonly IGlossaryService _glossaryService;

        public GlossaryController(IGlossaryService glossaryService)
        {
            _glossaryService = glossaryService;
        }

        // GET: api/Glossary/series/1
        [HttpGet("series/{seriesId}")]
        public async Task<IActionResult> GetBySeries(int seriesId)
        {
            var terms = await _glossaryService.GetGlossaryBySeriesAsync(seriesId);
            return Ok(terms);
        }

        // POST: api/Glossary
        [HttpPost]
        public async Task<IActionResult> CreateTerm([FromBody] CreateGlossaryTermRequest request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            try
            {
                var newTerm = await _glossaryService.AddTermAsync(request);
                return CreatedAtAction(nameof(GetBySeries), new { seriesId = newTerm.SeriesId }, newTerm);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        // PUT: api/Glossary/5
        [HttpPut("{id}")]
        public async Task<IActionResult> UpdateTerm(int id, [FromBody] CreateGlossaryTermRequest request)
        {
            if (!ModelState.IsValid)
                return BadRequest(ModelState);

            var updatedTerm = await _glossaryService.UpdateTermAsync(id, request);
            if (updatedTerm == null)
                return NotFound(new { message = "Termine non trovato." });

            return Ok(updatedTerm);
        }

        // DELETE: api/Glossary/5
        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteTerm(int id)
        {
            bool deleted = await _glossaryService.DeleteTermAsync(id);
            if (!deleted)
                return NotFound(new { message = "Termine non trovato." });

            return NoContent();
        }
    }
}
