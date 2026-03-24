using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Interfaces;
using MangaScanlationStudio.Models.DTOs.Requests;
using MangaScanlationStudio.Models.Entity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
    public class TranslationController : ControllerBase
    {
        private readonly ITranslationService _translationService;
        private readonly ITranslationGroupingService _translationGroupingService;
        private readonly ILogger<TranslationController> _logger;

        public TranslationController(ITranslationService translationService, ITranslationGroupingService translationGroupingService, ILogger<TranslationController> logger)
        {
            _translationService = translationService;
            _translationGroupingService = translationGroupingService;
            _logger = logger;
        }

        /// <summary>
        /// Avvia la traduzione automatica (tramite DeepL) di tutto il testo estratto per un determinato capitolo.
        /// </summary>
        /// <param name="chapterId">ID del capitolo da tradurre</param>
        /// <returns>Messaggio di successo o errore</returns>
        [HttpPost("chapter/{chapterId}")]
        // Opzionale: [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> TranslateChapter(int chapterId)
        {
            try
            {
                var result = await _translationService.TranslateChapterAsync(chapterId);

                if (!result)
                    return NotFound(new { message = $"Capitolo con ID {chapterId} non trovato o nessun testo da tradurre." });

                return Ok(new { message = "Traduzione automatica completata con successo. I testi in italiano sono stati salvati nel database." });
            }
            catch (Exception ex)
            {
                // Qui intercettiamo errori specifici, come la API Key non valida o errori di connessione a DeepL
                return StatusCode(500, new { message = $"Errore interno durante la traduzione: {ex.Message}" });
            }
        }


        [HttpGet("chapter/{chapterId:int}/groups-debug")]
        public async Task<IActionResult> GetGroupsDebug(int chapterId)
        {
            var groups = await _translationGroupingService.GetGroupsForChapterAsync(chapterId);
            return Ok(groups);
        }

        [HttpPost("chapter/{chapterId:int}/build-groups")]
        public async Task<IActionResult> BuildGroups(int chapterId)
        {
            var result = await _translationGroupingService.BuildGroupsForChapterAsync(chapterId);
            return Ok(result);
        }

        [HttpPatch("groups-debug/{groupId:int}")]
        public async Task<IActionResult> PatchGroupDebug(int groupId, [FromBody] TranslationGroupPatchDto patchDto)
        {
            if (groupId != patchDto.Id)
                return BadRequest(new { message = "L'ID del gruppo non corrisponde al body della richiesta." });

            try
            {
                var updatedGroup = await _translationGroupingService.PatchGroupAsync(patchDto);
                if (updatedGroup == null) return NotFound(new { message = "Gruppo non trovato." });

                return Ok(updatedGroup);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Errore durante il patch del gruppo {GroupId}", groupId);
                return StatusCode(500, new { message = $"Errore interno: {ex.Message}" });
            }
        }

        [HttpPost("groups-debug/{groupId}/merge-down")]
        public async Task<IActionResult> MergeGroupDown(int groupId)
        {
            var result = await _translationGroupingService.MergeGroupDownAsync(groupId);
            if (!result) return BadRequest(new { message = "Impossibile unire i gruppi. Verifica che esista un gruppo successivo nel pannello." });

            return Ok();
        }


        [HttpPost("blocks/{blockId}/detach")]
        public async Task<IActionResult> DetachBlock(int blockId)
        {
            var result = await _translationGroupingService.DetachBlockToNewGroupAsync(blockId);
            if (!result) return BadRequest(new { message = "Impossibile scollegare il blocco. Assicurati che faccia parte di un gruppo multiplo." });

            return Ok();
        }


    }
}
