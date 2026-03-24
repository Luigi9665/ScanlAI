namespace MangaScanlationStudio.Interfaces
{
    public interface ITranslationService
    {
        Task<bool> TranslateChapterAsync(int chapterId);
    }
}
