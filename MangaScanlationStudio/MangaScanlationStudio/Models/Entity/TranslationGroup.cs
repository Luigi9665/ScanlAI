using System.ComponentModel.DataAnnotations;

namespace MangaScanlationStudio.Models.Entity
{
    public class TranslationGroup
    {
        [Key]
        public int Id { get; set; }

        [Required]
        public int PanelId { get; set; }
        public Panel Panel { get; set; } = null!;

        [MaxLength(4000)]
        public string SourceText { get; set; } = string.Empty;

        [MaxLength(4000)]
        public string TranslatedText { get; set; } = string.Empty;

        [MaxLength(50)]
        public string SplitStrategy { get; set; } = "auto-proportional"; // manual | auto-proportional | auto-layout

        public bool NeedsReview { get; set; } = false;

        public ICollection<TextBlock> TextBlocks { get; set; } = new List<TextBlock>();
    }
}