using AgendaCitas.Api.Data;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Hubs;
using AgendaCitas.Api.Models;
using AgendaCitas.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace AgendaCitas.Api.Controllers;

[Route("citas")]
[Authorize]
public class CitasController(
    AppDbContext db,
    DisponibilidadService disponibilidad,
    NotificadorAgenda notificador,
    IConfiguration config,
    ILogger<CitasController> logger) : BaseApiController
{
    private int HorasMinimasCancelacion => config.GetValue("Agenda:HorasMinimasCancelacion", 2);

    /// <summary>
    /// Crea una cita. Valida que el horario siga libre y usa control de concurrencia
    /// optimista: si otro cliente reservó el mismo día al mismo tiempo, se vuelve a
    /// validar y, si el espacio ya se ocupó, responde 409.
    /// </summary>
    [HttpPost]
    [Authorize(Roles = nameof(Rol.Cliente))]
    public async Task<ActionResult<CitaDto>> Crear(CrearCitaRequest req, CancellationToken ct)
    {
        var inicio = new DateTime(req.FechaHoraInicio.Year, req.FechaHoraInicio.Month, req.FechaHoraInicio.Day,
            req.FechaHoraInicio.Hour, req.FechaHoraInicio.Minute, 0, DateTimeKind.Unspecified);
        var fecha = DateOnly.FromDateTime(inicio);

        const int maxIntentos = 6;
        for (var intento = 1; intento <= maxIntentos; intento++)
        {
            db.ChangeTracker.Clear();

            var servicio = await db.Servicios.AsNoTracking()
                .FirstOrDefaultAsync(s => s.Id == req.ServicioId && s.Activo, ct);
            if (servicio is null) return Error(404, "Servicio no encontrado o inactivo.");

            // 1) Leer PRIMERO la fila del día con su token de versión.
            //    Si otra reserva se guarda después de esta lectura, la versión cambia y nuestro
            //    guardado falla; si se guardó antes, la consulta de disponibilidad ya la ve.
            var agenda = await db.AgendaDias.FirstOrDefaultAsync(a => a.Fecha == fecha, ct);

            // 2) Validar que el horario siga libre.
            var disp = await disponibilidad.ObtenerAsync(servicio, fecha, ct);
            if (!disp.Abierto) return Error(400, disp.Mensaje ?? "No se puede reservar en esa fecha.", "FECHA_NO_DISPONIBLE");
            if (!disp.Espacios.Any(e => e.Inicio == inicio))
                return Error(409, "Ese horario ya no está disponible. Elige otro.", "HORARIO_OCUPADO");

            // 3) Modificar la fila del día: dos reservas simultáneas del mismo día no pueden
            //    guardarse las dos; la segunda falla por concurrencia y se vuelve a validar.
            if (agenda is null)
                db.AgendaDias.Add(new AgendaDia { Fecha = fecha, TotalReservas = 1 });
            else
                agenda.TotalReservas++;

            var cita = new Cita
            {
                UsuarioId = UsuarioId,
                ServicioId = servicio.Id,
                FechaHoraInicio = inicio,
                FechaHoraFin = inicio.AddMinutes(servicio.DuracionMinutos),
                DuracionMinutos = servicio.DuracionMinutos,
                Precio = servicio.Precio,
                Estado = EstadoCita.Pendiente,
                FechaCreacion = DateTime.Now
            };
            db.Citas.Add(cita);

            try
            {
                await db.SaveChangesAsync(ct);
            }
            catch (Exception ex) when (EsConflictoDeConcurrencia(ex))
            {
                logger.LogWarning("Conflicto de concurrencia al reservar {Fecha} (intento {Intento})", fecha, intento);
                // Espera corta y aleatoria para que los reintentos simultáneos no vuelvan a chocar.
                await Task.Delay(Random.Shared.Next(20, 60) * intento, ct);
                continue;
            }

            var dto = await ObtenerDto(cita.Id, ct);
            await notificador.DisponibilidadCambiadaAsync(inicio);
            await notificador.NuevaReservaAsync(dto!);
            return CreatedAtAction(nameof(Obtener), new { id = cita.Id }, dto);
        }

        return Error(409, "Mucha gente está reservando en este momento. Vuelve a consultar los horarios.", "CONCURRENCIA");
    }

    /// <summary>Citas del usuario autenticado (próximas e historial).</summary>
    [HttpGet("mias")]
    public async Task<ActionResult<List<CitaDto>>> Mias(CancellationToken ct)
    {
        var lista = await Proyectar(db.Citas.AsNoTracking()
                .Where(c => c.UsuarioId == UsuarioId)
                .OrderByDescending(c => c.FechaHoraInicio)
                .Take(300))
            .ToListAsync(ct);
        return Ok(lista.Select(ConPermisos).ToList());
    }

    /// <summary>Detalle de una cita (dueño o administrador).</summary>
    [HttpGet("{id:int}")]
    public async Task<ActionResult<CitaDto>> Obtener(int id, CancellationToken ct)
    {
        var dto = await ObtenerDto(id, ct);
        if (dto is null || (!EsAdmin && dto.UsuarioId != UsuarioId))
            return Error(404, "Cita no encontrada.");
        return Ok(dto);
    }

    /// <summary>Todas las citas con filtros (solo administrador). Fechas en formato yyyy-MM-dd.</summary>
    [HttpGet]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<ActionResult<List<CitaDto>>> Listar(
        [FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, [FromQuery] string? estado,
        [FromQuery] int? usuarioId, CancellationToken ct)
    {
        var d = (desde ?? DateOnly.FromDateTime(DateTime.Now)).ToDateTime(TimeOnly.MinValue);
        var h = (hasta ?? DateOnly.FromDateTime(d)).ToDateTime(TimeOnly.MinValue).AddDays(1);

        var query = db.Citas.AsNoTracking().Where(c => c.FechaHoraInicio >= d && c.FechaHoraInicio < h);

        if (!string.IsNullOrWhiteSpace(estado))
        {
            if (!Enum.TryParse<EstadoCita>(estado, true, out var e))
                return Error(400, "Estado inválido. Usa: Pendiente, Confirmada, Completada, Cancelada o NoAsistio.");
            query = query.Where(c => c.Estado == e);
        }
        if (usuarioId is not null) query = query.Where(c => c.UsuarioId == usuarioId);

        var lista = await Proyectar(query.OrderBy(c => c.FechaHoraInicio).Take(1000)).ToListAsync(ct);
        return Ok(lista.Select(ConPermisos).ToList());
    }

    /// <summary>
    /// Cancela una cita. El cliente solo puede cancelar sus citas y con la anticipación
    /// mínima configurada (2 horas por defecto); el administrador puede cancelar cualquiera.
    /// </summary>
    [HttpPut("{id:int}/cancelar")]
    public async Task<ActionResult<CitaDto>> Cancelar(int id, CancellationToken ct)
    {
        var cita = await db.Citas.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cita is null || (!EsAdmin && cita.UsuarioId != UsuarioId))
            return Error(404, "Cita no encontrada.");

        if (cita.Estado is not (EstadoCita.Pendiente or EstadoCita.Confirmada))
            return Error(400, $"La cita no se puede cancelar porque está {cita.Estado}.", "ESTADO_INVALIDO");

        if (!EsAdmin && cita.FechaHoraInicio - DateTime.Now < TimeSpan.FromHours(HorasMinimasCancelacion))
            return Error(400, $"Solo puedes cancelar con al menos {HorasMinimasCancelacion} horas de anticipación.", "FUERA_DE_TIEMPO");

        cita.Estado = EstadoCita.Cancelada;
        cita.FechaCancelacion = DateTime.Now;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Error(409, "La cita fue modificada por otra persona. Actualiza e intenta de nuevo.", "CONCURRENCIA");
        }

        var dto = await ObtenerDto(id, ct);
        await notificador.DisponibilidadCambiadaAsync(cita.FechaHoraInicio);
        await notificador.CitaCanceladaAsync(dto!);
        return Ok(dto);
    }

    /// <summary>Cambia el estado de una cita: Confirmada, Completada, NoAsistio o Cancelada (solo administrador).</summary>
    [HttpPut("{id:int}/estado")]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<ActionResult<CitaDto>> CambiarEstado(int id, CambiarEstadoRequest req, CancellationToken ct)
    {
        if (!Enum.TryParse<EstadoCita>(req.Estado, true, out var nuevo) || nuevo == EstadoCita.Pendiente)
            return Error(400, "Estado inválido. Usa: Confirmada, Completada, NoAsistio o Cancelada.");

        var cita = await db.Citas.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (cita is null) return Error(404, "Cita no encontrada.");

        if (cita.Estado == EstadoCita.Cancelada)
            return Error(400, "Una cita cancelada ya no puede cambiar de estado.", "ESTADO_INVALIDO");

        if ((nuevo is EstadoCita.Completada or EstadoCita.NoAsistio) && cita.FechaHoraInicio > DateTime.Now)
            return Error(400, "Solo se puede marcar como completada o no asistió una cita que ya empezó.", "ESTADO_INVALIDO");

        if (nuevo == EstadoCita.Confirmada && cita.Estado != EstadoCita.Pendiente)
            return Error(400, "Solo se pueden confirmar citas pendientes.", "ESTADO_INVALIDO");

        var liberaEspacio = nuevo == EstadoCita.Cancelada;
        cita.Estado = nuevo;
        if (liberaEspacio) cita.FechaCancelacion = DateTime.Now;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException)
        {
            return Error(409, "La cita fue modificada por otra persona. Actualiza e intenta de nuevo.", "CONCURRENCIA");
        }

        var dto = await ObtenerDto(id, ct);
        if (liberaEspacio) await notificador.DisponibilidadCambiadaAsync(cita.FechaHoraInicio);
        return Ok(dto);
    }

    // ---------- utilidades ----------

    private static IQueryable<CitaDto> Proyectar(IQueryable<Cita> q) =>
        q.Select(c => new CitaDto(
            c.Id, c.UsuarioId, c.Usuario.Nombre, c.Usuario.Telefono,
            c.ServicioId, c.Servicio.Nombre,
            c.FechaHoraInicio, c.FechaHoraFin, c.DuracionMinutos, c.Precio,
            c.Estado.ToString(), c.FechaCreacion, c.FechaCancelacion, false));

    private async Task<CitaDto?> ObtenerDto(int id, CancellationToken ct)
    {
        var dto = await Proyectar(db.Citas.AsNoTracking().Where(c => c.Id == id)).FirstOrDefaultAsync(ct);
        return dto is null ? null : ConPermisos(dto);
    }

    private CitaDto ConPermisos(CitaDto c)
    {
        var activa = c.Estado is nameof(EstadoCita.Pendiente) or nameof(EstadoCita.Confirmada);
        var aTiempo = c.FechaHoraInicio - DateTime.Now >= TimeSpan.FromHours(HorasMinimasCancelacion);
        return c with { PuedeCancelar = activa && (EsAdmin || aTiempo) };
    }

    private static bool EsConflictoDeConcurrencia(Exception ex) =>
        ex is DbUpdateConcurrencyException
        || (ex is DbUpdateException { InnerException: PostgresException pg }
            && pg.SqlState == PostgresErrorCodes.UniqueViolation);
}
