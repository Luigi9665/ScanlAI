using MangaScanlationStudio.Helpers;
using MangaScanlationStudio.Models.Entity;
using MangaScanlationStudio.Models.Enums;
using MangaScanlationStudio.Services; // Assicurati di usare il namespace giusto
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MangaScanlationStudio.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class DetectionController : ControllerBase
    {
        private readonly WatermarkDetectionService _watermarkDetectionService;
        private readonly ApplicationDbContext _db;

        public DetectionController(WatermarkDetectionService watermarkDetectionService, ApplicationDbContext db)
        {
            _watermarkDetectionService = watermarkDetectionService;
            _db = db;
        }

        // 1. ENDPOINT PER LANCIARE LO SCRIPT PYTHON SUL CAPITOLO
        [HttpPost("watermark/chapter/{chapterId:int}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> DetectWatermarks(int chapterId)
        {
            try
            {
                await _watermarkDetectionService.DetectForChapterAsync(chapterId);

                return Ok(new { message = "Rilevamento watermark completato. Puoi procedere alla revisione manuale se necessario." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore durante il rilevamento watermark: {ex.Message}" });
            }
        }

        // 2. ENDPOINT PER SALVARE LE COORDINATE MANUALI DAL FRONTEND
        public class UpdateWatermarkRequest
        {
            public int X { get; set; }
            public int Y { get; set; }
            public int Width { get; set; }
            public int Height { get; set; }
        }

        [HttpPut("watermark/panel/{panelId:int}")]
        [Authorize(Roles = $"{StringConstants.AdminRole},{StringConstants.EditorRole}")]
        public async Task<IActionResult> UpdateManualWatermark(int panelId, [FromBody] UpdateWatermarkRequest request)
        {
            try
            {
                var panel = await _db.Panels.FindAsync(panelId);
                if (panel == null)
                    return NotFound(new { message = $"Panel con ID {panelId} non trovato." });

                // Aggiorniamo le coordinate e settiamo la source su "Manual"
                panel.WatermarkX = request.X;
                panel.WatermarkY = request.Y;
                panel.WatermarkWidth = request.Width;
                panel.WatermarkHeight = request.Height;
                panel.WatermarkSource = WatermarkSource.Manual;

                await _db.SaveChangesAsync();

                return Ok(new { message = "Coordinate watermark salvate manualmente." });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = $"Errore durante il salvataggio manuale: {ex.Message}" });
            }
        }
    }
}
