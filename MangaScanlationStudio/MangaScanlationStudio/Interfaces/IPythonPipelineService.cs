namespace MangaScanlationStudio.Interfaces
{
    public interface IPythonPipelineService
    {
        Task<bool> RunFullAnalysisOnChapterAsync(int chapterId);

        // Aggiunto parametro isFinalStep con valore di default a true
        Task<bool> RunInpaintingForChapterAsync(int chapterId, bool isFinalStep = true);

        // Aggiunto parametro isFinalStep con valore di default a true
        Task<bool> RunTypesettingForChapterAsync(int chapterId, bool isFinalStep = true);
    }
}
