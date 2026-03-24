namespace MangaScanlationStudio.Exceptions
{
    public class CheckException : Exception
    {

        public string? Field { get; }

        public CheckException(string field, string message) : base(message)
        {
            Field = field;
        }

        public CheckException(string msg, Exception innerException) : base(msg, innerException) { }

    }
}
