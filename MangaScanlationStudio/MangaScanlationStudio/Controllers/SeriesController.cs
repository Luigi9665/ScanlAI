using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.DTOs.Responses;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class SeriesController : ControllerBase
    {
        private readonly ISeriesService _seriesService;

        public SeriesController(ISeriesService seriesService)
        {
            _seriesService = seriesService;
        }

        [HttpPost]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        [ProducesResponseType(typeof(SeriesResponse), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        public async Task<IActionResult> CreateSeries([FromForm] CreateSeriesRequest request)
        {
            try
            {
                var response = await _seriesService.CreateSeriesAsync(request);
                return CreatedAtAction(nameof(GetSeries), new { id = response.Id }, response);
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        [ProducesResponseType(typeof(List<SeriesResponse>), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetAllSeries()
        {
            var response = await _seriesService.GetAllSeriesAsync();
            return Ok(response);
        }

        [HttpGet("{id:int}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        [ProducesResponseType(typeof(SeriesResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> GetSeries(int id)
        {
            try
            {
                var response = await _seriesService.GetSeriesByIdAsync(id);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpGet("{id:int}/chapters/info")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        [ProducesResponseType(typeof(SeriesChapterInfoResponse), StatusCodes.Status200OK)]
        public async Task<IActionResult> GetSeriesChapterInfo(int id)
        {
            var info = await _seriesService.GetSeriesChapterInfoAsync(id);
            if (info == null) return NotFound(new { message = "Serie non trovata." });
            return Ok(info);
        }

        [HttpPatch("{id:int}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        [ProducesResponseType(typeof(SeriesResponse), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> UpdateSeries(int id, [FromForm] UpdateSeriesRequest request)
        {
            try
            {
                var response = await _seriesService.UpdateSeriesAsync(id, request);
                return Ok(response);
            }
            catch (Exception ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = StringConstants.AdminRole)] // Solo l'Admin può cancellare una serie
        [ProducesResponseType(StatusCodes.Status204NoContent)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<IActionResult> DeleteSeries(int id)
        {
            var success = await _seriesService.SoftDeleteSeriesAsync(id);
            if (!success)
            {
                return NotFound(new { message = "Serie non trovata o già eliminata." });
            }
            return NoContent();
        }
    }
}
