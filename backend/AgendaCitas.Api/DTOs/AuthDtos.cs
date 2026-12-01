using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.DTOs;

public record RegistroRequest(
    [Required, StringLength(100, MinimumLength = 2)] string Nombre,
    [Required, EmailAddress, StringLength(150)] string Correo,
    [Required, StringLength(100, MinimumLength = 6)] string Password,
    [StringLength(20)] string? Telefono);

public record LoginRequest(
    [Required, EmailAddress] string Correo,
    [Required] string Password);

public record UsuarioDto(int Id, string Nombre, string Correo, string? Telefono, string Rol, DateTime FechaRegistro);

public record AuthResponse(string Token, DateTime Expira, UsuarioDto Usuario);

public record ActualizarPerfilRequest(
    [Required, StringLength(100, MinimumLength = 2)] string Nombre,
    [StringLength(20)] string? Telefono);

public record TokenNotificacionesRequest([StringLength(200)] string? Token);
