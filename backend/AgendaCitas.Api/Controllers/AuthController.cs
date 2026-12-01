using AgendaCitas.Api.Data;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Models;
using AgendaCitas.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Controllers;

[Route("auth")]
public class AuthController(AppDbContext db, TokenService tokens) : BaseApiController
{
    /// <summary>Registra un cliente nuevo y devuelve su token JWT.</summary>
    [HttpPost("registro")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Registro(RegistroRequest req, CancellationToken ct)
    {
        var correo = req.Correo.Trim().ToLowerInvariant();
        if (await db.Usuarios.AnyAsync(u => u.Correo == correo, ct))
            return Error(409, "Ya existe una cuenta con ese correo.");

        var usuario = new Usuario
        {
            Nombre = req.Nombre.Trim(),
            Correo = correo,
            Telefono = string.IsNullOrWhiteSpace(req.Telefono) ? null : req.Telefono.Trim(),
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            Rol = Rol.Cliente,
            FechaRegistro = DateTime.Now
        };
        db.Usuarios.Add(usuario);
        await db.SaveChangesAsync(ct);

        return Ok(CrearRespuesta(usuario));
    }

    /// <summary>Inicia sesión con correo y contraseña. Devuelve el token JWT.</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest req, CancellationToken ct)
    {
        var correo = req.Correo.Trim().ToLowerInvariant();
        var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Correo == correo, ct);
        if (usuario is null || !BCrypt.Net.BCrypt.Verify(req.Password, usuario.PasswordHash))
            return Error(401, "Correo o contraseña incorrectos.");

        return Ok(CrearRespuesta(usuario));
    }

    /// <summary>Datos del usuario autenticado.</summary>
    [HttpGet("perfil")]
    [Authorize]
    public async Task<ActionResult<UsuarioDto>> Perfil(CancellationToken ct)
    {
        var usuario = await db.Usuarios.AsNoTracking().FirstOrDefaultAsync(u => u.Id == UsuarioId, ct);
        return usuario is null ? NotFound() : Ok(ADto(usuario));
    }

    /// <summary>Actualiza nombre y teléfono del usuario autenticado.</summary>
    [HttpPut("perfil")]
    [Authorize]
    public async Task<ActionResult<UsuarioDto>> ActualizarPerfil(ActualizarPerfilRequest req, CancellationToken ct)
    {
        var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Id == UsuarioId, ct);
        if (usuario is null) return NotFound();
        usuario.Nombre = req.Nombre.Trim();
        usuario.Telefono = string.IsNullOrWhiteSpace(req.Telefono) ? null : req.Telefono.Trim();
        await db.SaveChangesAsync(ct);
        return Ok(ADto(usuario));
    }

    /// <summary>Guarda el token de notificaciones push del dispositivo.</summary>
    [HttpPut("token-notificaciones")]
    [Authorize]
    public async Task<IActionResult> TokenNotificaciones(TokenNotificacionesRequest req, CancellationToken ct)
    {
        var usuario = await db.Usuarios.FirstOrDefaultAsync(u => u.Id == UsuarioId, ct);
        if (usuario is null) return NotFound();
        usuario.TokenNotificaciones = req.Token;
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private AuthResponse CrearRespuesta(Usuario u)
    {
        var (token, expira) = tokens.GenerarToken(u);
        return new AuthResponse(token, expira, ADto(u));
    }

    private static UsuarioDto ADto(Usuario u) =>
        new(u.Id, u.Nombre, u.Correo, u.Telefono, u.Rol.ToString(), u.FechaRegistro);
}
