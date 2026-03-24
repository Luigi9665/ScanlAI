using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [AllowAnonymous] // Importante: garantisce che questi endpoint siano accessibili senza Token JWT
    public class PublicReaderController : ControllerBase
    {
        private readonly IPublicReaderService _publicReaderService;

        public PublicReaderController(IPublicReaderService publicReaderService)
        {
            _publicReaderService = publicReaderService;
        }

        [HttpGet("latest-updates")]
        public async Task<IActionResult> GetLatestUpdates([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
        {
            try
            {
                var updates = await _publicReaderService.GetLatestUpdatesAsync(page, pageSize);
                return Ok(updates);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore interno del server: {ex.Message}" });
            }
        }


        [HttpGet("series/{seriesId}")]
        public async Task<IActionResult> GetSeriesDetails(int seriesId)
        {
            try
            {
                var details = await _publicReaderService.GetSeriesDetailsAsync(seriesId);

                if (details == null)
                    return NotFound(new { message = "Serie non trovata." });

                return Ok(details);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore interno del server: {ex.Message}" });
            }
        }

        [HttpGet("chapter/{chapterId}/read")]
        public async Task<IActionResult> ReadChapter(int chapterId)
        {
            try
            {
                var readerData = await _publicReaderService.GetChapterForReadingAsync(chapterId);

                if (readerData == null)
                    return NotFound(new { message = "Capitolo non trovato o non ancora pubblicato." });

                return Ok(readerData);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore interno del server: {ex.Message}" });
            }
        }

        /// <summary>
        /// ESPLORA: Ricerca avanzata e paginata delle serie
        /// </summary>
        [HttpGet("search")]
        public async Task<IActionResult> SearchSeries([FromQuery] SeriesSearchParamsDto searchParams)
        {
            try
            {
                var result = await _publicReaderService.SearchSeriesAsync(searchParams);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore interno del server: {ex.Message}" });
            }
        }

    }
}
