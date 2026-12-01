using System.Globalization;
using AgendaCitas.Api.Data;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Controllers;

[Authorize]
public class HorariosController(AppDbContext db) : BaseApiController
{
    public static readonly string[] NombresDias =
        ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

    /// <summary>Horario de atención de los 7 días de la semana.</summary>
    [HttpGet("horarios")]
    public async Task<ActionResult<List<HorarioDto>>> Listar(CancellationToken ct)
    {
        var horarios = await db.HorariosAtencion.AsNoTracking().ToListAsync(ct);
        var resultado = Enumerable.Range(0, 7).Select(d =>
        {
            var h = horarios.FirstOrDefault(x => (int)x.DiaSemana == d);
            return new HorarioDto(d, NombresDias[d], h is not null,
                h?.HoraApertura.ToString("HH:mm"), h?.HoraCierre.ToString("HH:mm"));
        }).ToList();
        return Ok(resultado);
    }

    /// <summary>Reemplaza el horario de la semana (solo administrador). Un día con Abierto = false queda cerrado.</summary>
    [HttpPut("horarios")]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<ActionResult<List<HorarioDto>>> Guardar(List<HorarioDiaRequest> dias, CancellationToken ct)
    {
        if (dias.Select(d => d.DiaSemana).Distinct().Count() != dias.Count)
            return Error(400, "Hay días repetidos.");

        var existentes = await db.HorariosAtencion.ToListAsync(ct);

        foreach (var dia in dias)
        {
            var actual = existentes.FirstOrDefault(h => (int)h.DiaSemana == dia.DiaSemana);
            if (!dia.Abierto)
            {
                if (actual is not null) db.HorariosAtencion.Remove(actual);
                continue;
            }

            if (!TryHora(dia.HoraApertura, out var abre) || !TryHora(dia.HoraCierre, out var cierra))
                return Error(400, $"Hora inválida para {NombresDias[dia.DiaSemana]}. Usa el formato HH:mm.");
            if (cierra <= abre)
                return Error(400, $"En {NombresDias[dia.DiaSemana]} la hora de cierre debe ser posterior a la de apertura.");

            if (actual is null)
            {
                db.HorariosAtencion.Add(new HorarioAtencion
                { DiaSemana = (DayOfWeek)dia.DiaSemana, HoraApertura = abre, HoraCierre = cierra });
            }
            else
            {
                actual.HoraApertura = abre;
                actual.HoraCierre = cierra;
            }
        }

        await db.SaveChangesAsync(ct);
        return await Listar(ct);
    }

    /// <summary>Días no laborables desde hoy en adelante (o todos con todos=true).</summary>
    [HttpGet("dias-no-laborables")]
    public async Task<ActionResult<List<DiaNoLaborableDto>>> DiasNoLaborables([FromQuery] bool todos = false, CancellationToken ct = default)
    {
        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var query = db.DiasNoLaborables.AsNoTracking();
        if (!todos) query = query.Where(d => d.Fecha >= hoy);
        var lista = await query.OrderBy(d => d.Fecha)
            .Select(d => new DiaNoLaborableDto(d.Id, d.Fecha, d.Motivo))
            .ToListAsync(ct);
        return Ok(lista);
    }

    /// <summary>Registra un día no laborable (solo administrador).</summary>
    [HttpPost("dias-no-laborables")]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<ActionResult<DiaNoLaborableDto>> AgregarDia(DiaNoLaborableRequest req, CancellationToken ct)
    {
        if (await db.DiasNoLaborables.AnyAsync(d => d.Fecha == req.Fecha, ct))
            return Error(409, "Esa fecha ya está registrada como no laborable.");

        var dia = new DiaNoLaborable { Fecha = req.Fecha, Motivo = req.Motivo.Trim() };
        db.DiasNoLaborables.Add(dia);
        await db.SaveChangesAsync(ct);

        var inicio = req.Fecha.ToDateTime(TimeOnly.MinValue);
        var citasAfectadas = await db.Citas.CountAsync(c => c.FechaHoraInicio >= inicio
            && c.FechaHoraInicio < inicio.AddDays(1)
            && (c.Estado == EstadoCita.Pendiente || c.Estado == EstadoCita.Confirmada), ct);
        if (citasAfectadas > 0)
            Response.Headers["X-Citas-Afectadas"] = citasAfectadas.ToString();

        return Ok(new DiaNoLaborableDto(dia.Id, dia.Fecha, dia.Motivo));
    }

    [HttpDelete("dias-no-laborables/{id:int}")]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<IActionResult> EliminarDia(int id, CancellationToken ct)
    {
        var dia = await db.DiasNoLaborables.FirstOrDefaultAsync(d => d.Id == id, ct);
        if (dia is null) return Error(404, "No encontrado.");
        db.DiasNoLaborables.Remove(dia);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static bool TryHora(string? texto, out TimeOnly hora) =>
        TimeOnly.TryParseExact(texto, ["HH:mm", "H:mm"], CultureInfo.InvariantCulture, DateTimeStyles.None, out hora);
}
