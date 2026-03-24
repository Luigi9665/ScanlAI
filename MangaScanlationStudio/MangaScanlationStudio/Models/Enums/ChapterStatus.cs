namespace MangaScanlationStudio.Models.Enums
{
    public enum ChapterStatus
    {
        Uploaded = 0,           // RAW caricate
        OcrProcessing = 1,      // YOLO sta estraendo il testo
        PendingRevision = 2,    // Testi estratti, in attesa di traduzione o revisione
        Cleaning = 3,           // LaMa sta cancellando il testo (Inpainting in corso)
        ReadyForTypeset = 4,    // Immagini pulite, testi tradotti. Pronto per l'inserimento finale
        Typesetting = 5,        // Inserimento testo sull'immagine in corso
        Published = 6           // Lavoro finito, visibile agli utenti
    }
}
