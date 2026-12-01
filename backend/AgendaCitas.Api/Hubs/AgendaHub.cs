using AgendaCitas.Api.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace AgendaCitas.Api.Hubs;

/// <summary>
/// Hub de tiempo real. Todos los usuarios conectados reciben "DisponibilidadCambiada"
/// cuando un horario se ocupa o se libera; los administradores además reciben
/// "NuevaReserva" y "CitaCancelada".
/// </summary>
[Authorize]
public class AgendaHub : Hub
{
    public const string GrupoAdmins = "admins";

    public override async Task OnConnectedAsync()
    {
        if (Context.User?.IsInRole("Administrador") == true)
            await Groups.AddToGroupAsync(Context.ConnectionId, GrupoAdmins);
        await base.OnConnectedAsync();
    }
}

public class NotificadorAgenda(IHubContext<AgendaHub> hub)
{
    public Task DisponibilidadCambiadaAsync(DateTime fecha) =>
        hub.Clients.All.SendAsync("DisponibilidadCambiada", DateOnly.FromDateTime(fecha).ToString("yyyy-MM-dd"));

    public Task NuevaReservaAsync(CitaDto cita) =>
        hub.Clients.Group(AgendaHub.GrupoAdmins).SendAsync("NuevaReserva", cita);

    public Task CitaCanceladaAsync(CitaDto cita) =>
        hub.Clients.Group(AgendaHub.GrupoAdmins).SendAsync("CitaCancelada", cita);
}
