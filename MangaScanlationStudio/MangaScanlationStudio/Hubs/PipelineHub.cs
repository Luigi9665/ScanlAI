using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace MangaScanlationStudio.Hubs
{
    // Solo chi è autorizzato può connettersi a questa porta
    [Authorize(Roles = "Admin,Editor")]
    public class PipelineHub : Hub
    {
        // Il frontend chiamerà questo metodo per "iscriversi" agli aggiornamenti di un capitolo specifico
        public async Task JoinChapterGroup(int chapterId)
        {
            await Groups.AddToGroupAsync(Context.ConnectionId, $"chapter_{chapterId}");
        }

        public async Task LeaveChapterGroup(int chapterId)
        {
            await Groups.RemoveFromGroupAsync(Context.ConnectionId, $"chapter_{chapterId}");
        }
    }
}
