namespace MangaScanlationStudio.Models.DTOs.Sources
{
    public class SearchMangaDexRequest
    {
        public string Query { get; set; } = string.Empty;
        public int Limit { get; set; } = 10;
        public int Offset { get; set; } = 0;
    }
}
