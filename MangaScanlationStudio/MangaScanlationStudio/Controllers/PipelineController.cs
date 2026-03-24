using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class PipelineController : ControllerBase
    {
        private readonly IPythonPipelineService _pipelineService;

        public PipelineController(IPythonPipelineService pipelineService)
        {
            _pipelineService = pipelineService;
        }

        [HttpPost("analysis/chapter/{id:int}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> StartAnalysis(int id)
        {
            try
            {
                var result = await _pipelineService.RunFullAnalysisOnChapterAsync(id);
                return Ok(new { message = "Elaborazione AI (OCR e Watermark) completata. Il capitolo è in attesa di revisione." });
            }
            catch (Exception ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        // Endpoint SOLO per il Cleaner
        [HttpPost("chapter/{chapterId}/clean")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> CleanChapterImages(int chapterId)
        {
            try
            {
                // isFinalStep = true così il SignalR dice "Fatto!"
                var result = await _pipelineService.RunInpaintingForChapterAsync(chapterId, true);
                if (!result) return NotFound(new { message = "Errore durante la pulizia." });
                return Ok(new { message = "Pulizia completata. Ora puoi procedere al Typesetting." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore: {ex.Message}" });
            }
        }

        // Endpoint SOLO per il Typesetter
        [HttpPost("chapter/{chapterId}/typeset")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> RunTypesetting(int chapterId)
        {
            try
            {
                var result = await _pipelineService.RunTypesettingForChapterAsync(chapterId, true);
                if (!result) return NotFound(new { message = "Errore durante il typesetting." });
                return Ok(new { message = "Typesetting completato! Capitolo pronto." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore: {ex.Message}" });
            }
        }
    }
}
