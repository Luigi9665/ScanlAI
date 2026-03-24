namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class UpdatePanelWatermarkRequest
    {
        public int PanelId { get; set; }
        public int? WatermarkX { get; set; }
        public int? WatermarkY { get; set; }
        public int? WatermarkWidth { get; set; }
        public int? WatermarkHeight { get; set; }
        // true = l'editore ha confermato questo panel (anche se non c'è watermark)
        public bool IsConfirmed { get; set; }
    }
}
