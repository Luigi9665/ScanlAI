namespace MangaScanlationStudio.Models.DTOs.Responses
{
    public class TranslationGroupingResultDto
    {
        public int ChapterId { get; set; }
        public int GroupsCreated { get; set; }
        public int BlocksAssigned { get; set; }
        public int SkippedBlocks { get; set; }
        public int BlocksMarkedForReview { get; set; }
    }
}