using AgendaCitas.Api.Data;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Controllers;

/// <summary>
/// Módulo de análisis de datos. Todas las cifras se calculan en la base de datos con
/// consultas agregadas de EF Core (GroupBy, Count, Sum) ejecutadas de forma asíncrona.
/// Si no se indica periodo, se analizan los últimos 90 días hasta hoy.
/// </summary>
[Route("estadisticas")]
[Authorize(Roles = nameof(Rol.Administrador))]
public class EstadisticasController(AppDbContext db) : BaseApiController
{
    /// <summary>Horas y días pico: ocupación promedio por hora del día y por día de la semana.</summary>
    [HttpGet("ocupacion")]
    public async Task<ActionResult<OcupacionDto>> Ocupacion([FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, CancellationToken ct)
    {
        var (d, h) = Periodo(desde, hasta);
        var (ini, fin) = (d.ToDateTime(TimeOnly.MinValue), h.ToDateTime(TimeOnly.MinValue).AddDays(1));

        var citas = db.Citas.AsNoTracking()
            .Where(c => c.FechaHoraInicio >= ini && c.FechaHoraInicio < fin && c.Estado != EstadoCita.Cancelada);

        // Consultas agregadas: se agrupan en PostgreSQL por hora y por día de la semana.
        var porHora = await citas
            .GroupBy(c => c.FechaHoraInicio.Hour)
            .Select(g => new { Hora = g.Key, Total = g.Count(), Minutos = g.Sum(c => c.DuracionMinutos) })
            .ToListAsync(ct);

        var porDia = await citas
            .GroupBy(c => c.FechaHoraInicio.DayOfWeek)
            .Select(g => new { Dia = g.Key, Total = g.Count(), Minutos = g.Sum(c => c.DuracionMinutos) })
            .ToListAsync(ct);

        // Denominadores: cuántos días del periodo estuvo abierto el negocio en cada hora / día.
        var calendario = await CalendarioAsync(d, h, ct);

        var horasAbiertas = calendario.SelectMany(x => x.Horas).Distinct().OrderBy(x => x).ToList();
        var listaHoras = horasAbiertas.Select(hora =>
        {
            var dias = calendario.Count(x => x.Horas.Contains(hora));
            var dato = porHora.FirstOrDefault(p => p.Hora == hora);
            var total = dato?.Total ?? 0;
            var minutos = dato?.Minutos ?? 0;
            return new OcupacionFranjaDto(hora, $"{hora:00}:00", total,
                Redondear(dias == 0 ? 0 : (double)total / dias),
                Redondear(dias == 0 ? 0 : Math.Min(100, minutos * 100.0 / (dias * 60))));
        }).ToList();

        var listaDias = Enumerable.Range(0, 7).Select(i => (DayOfWeek)((i + 1) % 7)) // lunes a domingo
            .Select(dia =>
            {
                var diasAbiertos = calendario.Where(x => x.Fecha.DayOfWeek == dia).ToList();
                var minutosDisponibles = diasAbiertos.Sum(x => x.MinutosAbierto);
                var dato = porDia.FirstOrDefault(p => p.Dia == dia);
                var total = dato?.Total ?? 0;
                return new OcupacionFranjaDto((int)dia, HorariosController.NombresDias[(int)dia], total,
                    Redondear(diasAbiertos.Count == 0 ? 0 : (double)total / diasAbiertos.Count),
                    Redondear(minutosDisponibles == 0 ? 0 : Math.Min(100, (dato?.Minutos ?? 0) * 100.0 / minutosDisponibles)));
            }).ToList();

        var horaPico = listaHoras.Where(x => x.TotalCitas > 0).MaxBy(x => x.PorcentajeOcupacion)?.Etiqueta;
        var diaPico = listaDias.Where(x => x.TotalCitas > 0).MaxBy(x => x.PorcentajeOcupacion)?.Etiqueta;

        return Ok(new OcupacionDto(new PeriodoDto(d, h, calendario.Count), listaHoras, listaDias, horaPico, diaPico));
    }

    /// <summary>Servicios más solicitados y su aporte a los ingresos del periodo (ingresos = citas completadas).</summary>
    [HttpGet("servicios")]
    public async Task<ActionResult<ServiciosEstadisticaDto>> Servicios([FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, CancellationToken ct)
    {
        var (d, h) = Periodo(desde, hasta);
        var (ini, fin) = (d.ToDateTime(TimeOnly.MinValue), h.ToDateTime(TimeOnly.MinValue).AddDays(1));

        var datos = await db.Citas.AsNoTracking()
            .Where(c => c.FechaHoraInicio >= ini && c.FechaHoraInicio < fin && c.Estado != EstadoCita.Cancelada)
            .GroupBy(c => new { c.ServicioId, c.Servicio.Nombre })
            .Select(g => new
            {
                g.Key.ServicioId,
                g.Key.Nombre,
                Total = g.Count(),
                Completadas = g.Count(c => c.Estado == EstadoCita.Completada),
                Ingresos = g.Sum(c => c.Estado == EstadoCita.Completada ? c.Precio : 0m)
            })
            .OrderByDescending(x => x.Total)
            .ToListAsync(ct);

        var totalSolicitudes = datos.Sum(x => x.Total);
        var ingresosTotales = datos.Sum(x => x.Ingresos);

        var lista = datos.Select(x => new ServicioEstadisticaDto(
            x.ServicioId, x.Nombre, x.Total, x.Completadas, x.Ingresos,
            Redondear(totalSolicitudes == 0 ? 0 : x.Total * 100.0 / totalSolicitudes),
            Redondear(ingresosTotales == 0 ? 0 : (double)(x.Ingresos * 100 / ingresosTotales)))).ToList();

        var dias = (await CalendarioAsync(d, h, ct)).Count;
        return Ok(new ServiciosEstadisticaDto(new PeriodoDto(d, h, dias), totalSolicitudes, ingresosTotales, lista));
    }

    /// <summary>
    /// Tasa de cancelación (canceladas / total de citas) y de inasistencia
    /// (no asistió / citas que no se cancelaron), general y por servicio.
    /// </summary>
    [HttpGet("cancelaciones")]
    public async Task<ActionResult<CancelacionesDto>> Cancelaciones([FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, CancellationToken ct)
    {
        var (d, h) = Periodo(desde, hasta);
        var (ini, fin) = (d.ToDateTime(TimeOnly.MinValue), h.ToDateTime(TimeOnly.MinValue).AddDays(1));

        var datos = await db.Citas.AsNoTracking()
            .Where(c => c.FechaHoraInicio >= ini && c.FechaHoraInicio < fin)
            .GroupBy(c => new { c.ServicioId, c.Servicio.Nombre })
            .Select(g => new
            {
                g.Key.ServicioId,
                g.Key.Nombre,
                Total = g.Count(),
                Canceladas = g.Count(c => c.Estado == EstadoCita.Cancelada),
                NoAsistio = g.Count(c => c.Estado == EstadoCita.NoAsistio)
            })
            .ToListAsync(ct);

        var porServicio = datos
            .Select(x => Tasa(x.ServicioId, x.Nombre, x.Total, x.Canceladas, x.NoAsistio))
            .OrderByDescending(x => x.TasaCancelacion)
            .ToList();

        var general = Tasa(null, "General", datos.Sum(x => x.Total), datos.Sum(x => x.Canceladas), datos.Sum(x => x.NoAsistio));

        var dias = (await CalendarioAsync(d, h, ct)).Count;
        return Ok(new CancelacionesDto(new PeriodoDto(d, h, dias), general, porServicio));
    }

    /// <summary>
    /// (Opcional) Demanda estimada de los próximos 7 días: promedio de citas del mismo día
    /// de la semana en las últimas 8 semanas, junto con las citas que ya están agendadas.
    /// </summary>
    [HttpGet("prediccion")]
    public async Task<ActionResult<PrediccionDto>> Prediccion(CancellationToken ct)
    {
        const int semanas = 8;
        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var desde = hoy.AddDays(-7 * semanas);

        var historicoPorFecha = await db.Citas.AsNoTracking()
            .Where(c => c.FechaHoraInicio >= desde.ToDateTime(TimeOnly.MinValue)
                        && c.FechaHoraInicio < hoy.ToDateTime(TimeOnly.MinValue)
                        && c.Estado != EstadoCita.Cancelada)
            .GroupBy(c => c.FechaHoraInicio.Date)
            .Select(g => new { Fecha = g.Key, Total = g.Count() })
            .ToListAsync(ct);

        var calendarioHistorico = await CalendarioAsync(desde, hoy.AddDays(-1), ct);
        var calendarioFuturo = await CalendarioAsync(hoy, hoy.AddDays(6), ct);

        var inicioFuturo = hoy.ToDateTime(TimeOnly.MinValue);
        var finFuturo = inicioFuturo.AddDays(7);
        var agendadas = await db.Citas.AsNoTracking()
            .Where(c => c.FechaHoraInicio >= inicioFuturo && c.FechaHoraInicio < finFuturo && c.Estado != EstadoCita.Cancelada)
            .GroupBy(c => c.FechaHoraInicio.Date)
            .Select(g => new { Fecha = g.Key, Total = g.Count() })
            .ToListAsync(ct);

        var dias = Enumerable.Range(0, 7).Select(i =>
        {
            var fecha = hoy.AddDays(i);
            var abierto = calendarioFuturo.Any(x => x.Fecha == fecha);
            var mismosDias = calendarioHistorico.Where(x => x.Fecha.DayOfWeek == fecha.DayOfWeek).Select(x => x.Fecha).ToList();
            var promedio = mismosDias.Count == 0 ? 0 :
                mismosDias.Average(f => historicoPorFecha.FirstOrDefault(x => DateOnly.FromDateTime(x.Fecha) == f)?.Total ?? 0);
            var yaAgendadas = agendadas.FirstOrDefault(x => DateOnly.FromDateTime(x.Fecha) == fecha)?.Total ?? 0;
            return new PrediccionDiaDto(fecha, HorariosController.NombresDias[(int)fecha.DayOfWeek],
                abierto ? Redondear(promedio) : 0, yaAgendadas, abierto);
        }).ToList();

        return Ok(new PrediccionDto(semanas, dias));
    }

    // ---------- utilidades ----------

    private record DiaAbierto(DateOnly Fecha, int MinutosAbierto, HashSet<int> Horas);

    /// <summary>Días del periodo en que el negocio abrió, con sus minutos y horas de atención.</summary>
    private async Task<List<DiaAbierto>> CalendarioAsync(DateOnly desde, DateOnly hasta, CancellationToken ct)
    {
        var horarios = await db.HorariosAtencion.AsNoTracking().ToListAsync(ct);
        var cerrados = (await db.DiasNoLaborables.AsNoTracking()
            .Where(x => x.Fecha >= desde && x.Fecha <= hasta)
            .Select(x => x.Fecha).ToListAsync(ct)).ToHashSet();

        var resultado = new List<DiaAbierto>();
        for (var f = desde; f <= hasta; f = f.AddDays(1))
        {
            var horario = horarios.FirstOrDefault(x => x.DiaSemana == f.DayOfWeek);
            if (horario is null || cerrados.Contains(f)) continue;

            var horas = new HashSet<int>();
            for (var hora = horario.HoraApertura.Hour; hora < horario.HoraCierre.Hour || (hora == horario.HoraCierre.Hour && horario.HoraCierre.Minute > 0); hora++)
                horas.Add(hora);

            resultado.Add(new DiaAbierto(f, (int)(horario.HoraCierre - horario.HoraApertura).TotalMinutes, horas));
        }
        return resultado;
    }

    private static (DateOnly Desde, DateOnly Hasta) Periodo(DateOnly? desde, DateOnly? hasta)
    {
        var h = hasta ?? DateOnly.FromDateTime(DateTime.Now);
        var d = desde ?? h.AddDays(-89);
        if (d > h) (d, h) = (h, d);
        if (h.DayNumber - d.DayNumber > 730) d = h.AddDays(-730);
        return (d, h);
    }

    private static TasaDto Tasa(int? id, string nombre, int total, int canceladas, int noAsistio)
    {
        var mantenidas = total - canceladas;
        return new TasaDto(id, nombre, total, canceladas, noAsistio,
            Redondear(total == 0 ? 0 : canceladas * 100.0 / total),
            Redondear(mantenidas == 0 ? 0 : noAsistio * 100.0 / mantenidas));
    }

    private static double Redondear(double v) => Math.Round(v, 1);
}
