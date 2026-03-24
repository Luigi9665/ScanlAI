namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class GlossaryTermDto
    {
        public int Id { get; set; }
        public string EnglishTerm { get; set; } = string.Empty;
        public string ItalianTranslation { get; set; } = string.Empty;
        public int SeriesId { get; set; }
        public DateTime AddedAt { get; set; }
    }
}
