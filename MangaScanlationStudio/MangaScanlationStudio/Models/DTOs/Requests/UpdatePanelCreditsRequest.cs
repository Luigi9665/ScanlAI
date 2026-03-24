namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class UpdatePanelCreditsRequest
    {
        public int PanelId { get; set; }
        public int? CreditsX { get; set; }
        public int? CreditsY { get; set; }
        public int? CreditsWidth { get; set; }
        public int? CreditsHeight { get; set; }
        public bool IsConfirmed { get; set; }
    }

}
