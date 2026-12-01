using AgendaCitas.Api.Data;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Services;

/// <summary>
/// Calcula los espacios libres de un día para un servicio, con base en el horario de
/// atención, los días no laborables, la duración del servicio y las citas ya agendadas.
/// El negocio atiende una cita a la vez (un solo prestador).
/// </summary>
public class DisponibilidadService(AppDbContext db, IConfiguration config)
{
    public int IntervaloMinutos => config.GetValue("Agenda:IntervaloMinutos", 30);
    public int DiasMaximosAnticipacion => config.GetValue("Agenda:DiasMaximosAnticipacion", 60);

    public async Task<DisponibilidadDto> ObtenerAsync(Servicio servicio, DateOnly fecha, CancellationToken ct = default)
    {
        var ahora = DateTime.Now;
        var hoy = DateOnly.FromDateTime(ahora);

        if (fecha < hoy)
            return Cerrado(servicio, fecha, "La fecha ya pasó.");

        if (fecha > hoy.AddDays(DiasMaximosAnticipacion))
            return Cerrado(servicio, fecha, $"Solo se puede reservar con un máximo de {DiasMaximosAnticipacion} días de anticipación.");

        var noLaborable = await db.DiasNoLaborables.AsNoTracking()
            .FirstOrDefaultAsync(d => d.Fecha == fecha, ct);
        if (noLaborable is not null)
            return Cerrado(servicio, fecha, $"Día no laborable: {noLaborable.Motivo}");

        var horario = await db.HorariosAtencion.AsNoTracking()
            .FirstOrDefaultAsync(h => h.DiaSemana == fecha.DayOfWeek, ct);
        if (horario is null)
            return Cerrado(servicio, fecha, "El negocio no abre este día.");

        var inicioDia = fecha.ToDateTime(TimeOnly.MinValue);
        var finDia = inicioDia.AddDays(1);

        // Citas que ocupan la agenda ese día (las canceladas liberan su espacio).
        var ocupadas = await db.Citas.AsNoTracking()
            .Where(c => c.FechaHoraInicio < finDia && c.FechaHoraFin > inicioDia
                        && c.Estado != EstadoCita.Cancelada)
            .Select(c => new { c.FechaHoraInicio, c.FechaHoraFin })
            .ToListAsync(ct);

        var apertura = fecha.ToDateTime(horario.HoraApertura);
        var cierre = fecha.ToDateTime(horario.HoraCierre);
        var espacios = new List<EspacioDto>();

        for (var inicio = apertura; inicio.AddMinutes(servicio.DuracionMinutos) <= cierre; inicio = inicio.AddMinutes(IntervaloMinutos))
        {
            var fin = inicio.AddMinutes(servicio.DuracionMinutos);
            if (inicio <= ahora) continue;

            var empalma = ocupadas.Any(o => inicio < o.FechaHoraFin && fin > o.FechaHoraInicio);
            if (!empalma) espacios.Add(new EspacioDto(inicio, fin));
        }

        return new DisponibilidadDto(servicio.Id, fecha, true,
            espacios.Count == 0 ? "No quedan horarios libres este día." : null, espacios);
    }

    private static DisponibilidadDto Cerrado(Servicio s, DateOnly fecha, string mensaje) =>
        new(s.Id, fecha, false, mensaje, []);
}
