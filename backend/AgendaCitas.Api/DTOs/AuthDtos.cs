using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.DTOs;

public record RegistroRequest(
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "El nombre debe tener entre 2 y 100 caracteres.")] string Nombre,
    [Required(ErrorMessage = "El correo es obligatorio.")]
    [EmailAddress(ErrorMessage = "El correo no es válido.")]
    [StringLength(150, ErrorMessage = "El correo es demasiado largo.")] string Correo,
    [Required(ErrorMessage = "La contraseña es obligatoria.")]
    [StringLength(100, MinimumLength = 6, ErrorMessage = "La contraseña debe tener al menos 6 caracteres.")] string Password,
    [StringLength(20, ErrorMessage = "El teléfono es demasiado largo.")] string? Telefono);

public record LoginRequest(
    [Required(ErrorMessage = "El correo es obligatorio.")]
    [EmailAddress(ErrorMessage = "El correo no es válido.")] string Correo,
    [Required(ErrorMessage = "La contraseña es obligatoria.")] string Password);

public record UsuarioDto(int Id, string Nombre, string Correo, string? Telefono, string Rol, DateTime FechaRegistro);

public record AuthResponse(string Token, DateTime Expira, UsuarioDto Usuario);

public record ActualizarPerfilRequest(
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "El nombre debe tener entre 2 y 100 caracteres.")] string Nombre,
    [StringLength(20, ErrorMessage = "El teléfono es demasiado largo.")] string? Telefono);

public record TokenNotificacionesRequest([StringLength(200)] string? Token);
