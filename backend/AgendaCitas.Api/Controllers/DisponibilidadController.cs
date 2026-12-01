using AgendaCitas.Api.Data;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Controllers;

[Route("disponibilidad")]
[Authorize]
public class DisponibilidadController(AppDbContext db, DisponibilidadService disponibilidad) : BaseApiController
{
    /// <summary>Espacios libres para un servicio en una fecha (formato yyyy-MM-dd).</summary>
    [HttpGet]
    public async Task<ActionResult<DisponibilidadDto>> Obtener([FromQuery] int servicioId, [FromQuery] DateOnly fecha, CancellationToken ct)
    {
        var servicio = await db.Servicios.AsNoTracking()
            .FirstOrDefaultAsync(s => s.Id == servicioId && s.Activo, ct);
        if (servicio is null) return Error(404, "Servicio no encontrado o inactivo.");

        return Ok(await disponibilidad.ObtenerAsync(servicio, fecha, ct));
    }
}
