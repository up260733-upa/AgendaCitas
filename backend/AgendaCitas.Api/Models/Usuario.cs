using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.Models;

public class Usuario
{
    public int Id { get; set; }

    [MaxLength(100)]
    public string Nombre { get; set; } = string.Empty;

    [MaxLength(150)]
    public string Correo { get; set; } = string.Empty;

    [MaxLength(100)]
    public string PasswordHash { get; set; } = string.Empty;

    [MaxLength(20)]
    public string? Telefono { get; set; }

    public Rol Rol { get; set; } = Rol.Cliente;

    public DateTime FechaRegistro { get; set; }

    /// <summary>Token de notificaciones push del dispositivo (opcional).</summary>
    [MaxLength(200)]
    public string? TokenNotificaciones { get; set; }

    public ICollection<Cita> Citas { get; set; } = new List<Cita>();
}
