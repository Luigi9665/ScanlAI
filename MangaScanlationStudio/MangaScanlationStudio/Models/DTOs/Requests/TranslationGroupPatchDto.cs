namespace MangaScanlationStudio.Models.DTOs.Requests
{
    public class TranslationGroupPatchDto
    {
        public int Id { get; set; }                       // Id del gruppo da modificare
        public string? SourceText { get; set; }          // Testo sorgente eventualmente corretto
        public bool? NeedsReview { get; set; }           // Flag gruppo
        public List<TextBlockPatchDto>? Blocks { get; set; } // Blocchi del gruppo
    }

    public class TextBlockPatchDto
    {
        public int Id { get; set; }                       // Id del blocco
        public int? ReadingOrder { get; set; }           // Nuovo ordine lettura
        public bool? NeedsReview { get; set; }           // Flag revisione
        public string? CleanedText { get; set; }         // Modifica testo pulito se necessaria
        public string? TranslatedText { get; set; }      // Modifica testo tradotto
        public string? TextType { get; set; }            // NUOVO: Tipo di testo (dialogue, narration, thought)
    }
}
