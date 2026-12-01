using AgendaCitas.Api.Data;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Controllers;

[Route("servicios")]
[Authorize]
public class ServiciosController(AppDbContext db) : BaseApiController
{
    /// <summary>Lista los servicios activos. Un administrador puede pedir también los inactivos.</summary>
    [HttpGet]
    public async Task<ActionResult<List<ServicioDto>>> Listar([FromQuery] bool incluirInactivos = false, CancellationToken ct = default)
    {
        var query = db.Servicios.AsNoTracking();
        if (!(incluirInactivos && EsAdmin))
            query = query.Where(s => s.Activo);

        var lista = await query
            .OrderByDescending(s => s.Activo).ThenBy(s => s.Nombre)
            .Select(s => new ServicioDto(s.Id, s.Nombre, s.Descripcion, s.DuracionMinutos, s.Precio, s.Activo))
            .ToListAsync(ct);
        return Ok(lista);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<ServicioDto>> Obtener(int id, CancellationToken ct)
    {
        var s = await db.Servicios.AsNoTracking().FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s is null || (!s.Activo && !EsAdmin)) return Error(404, "Servicio no encontrado.");
        return Ok(ADto(s));
    }

    /// <summary>Crea un servicio (solo administrador).</summary>
    [HttpPost]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<ActionResult<ServicioDto>> Crear(ServicioRequest req, CancellationToken ct)
    {
        var s = new Servicio();
        Aplicar(s, req);
        db.Servicios.Add(s);
        await db.SaveChangesAsync(ct);
        return CreatedAtAction(nameof(Obtener), new { id = s.Id }, ADto(s));
    }

    /// <summary>Edita un servicio; con Activo = false se desactiva (solo administrador).</summary>
    [HttpPut("{id:int}")]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<ActionResult<ServicioDto>> Editar(int id, ServicioRequest req, CancellationToken ct)
    {
        var s = await db.Servicios.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s is null) return Error(404, "Servicio no encontrado.");
        Aplicar(s, req);
        await db.SaveChangesAsync(ct);
        return Ok(ADto(s));
    }

    /// <summary>Desactiva un servicio sin borrarlo (sus citas históricas se conservan).</summary>
    [HttpDelete("{id:int}")]
    [Authorize(Roles = nameof(Rol.Administrador))]
    public async Task<IActionResult> Desactivar(int id, CancellationToken ct)
    {
        var s = await db.Servicios.FirstOrDefaultAsync(x => x.Id == id, ct);
        if (s is null) return Error(404, "Servicio no encontrado.");
        s.Activo = false;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static void Aplicar(Servicio s, ServicioRequest req)
    {
        s.Nombre = req.Nombre.Trim();
        s.Descripcion = string.IsNullOrWhiteSpace(req.Descripcion) ? null : req.Descripcion.Trim();
        s.DuracionMinutos = req.DuracionMinutos;
        s.Precio = req.Precio;
        s.Activo = req.Activo;
    }

    private static ServicioDto ADto(Servicio s) =>
        new(s.Id, s.Nombre, s.Descripcion, s.DuracionMinutos, s.Precio, s.Activo);
}
