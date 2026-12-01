namespace AgendaCitas.Api.Models;

public class Cita
{
    public int Id { get; set; }

    public int UsuarioId { get; set; }
    public Usuario Usuario { get; set; } = null!;

    public int ServicioId { get; set; }
    public Servicio Servicio { get; set; } = null!;

    public DateTime FechaHoraInicio { get; set; }

    public DateTime FechaHoraFin { get; set; }

    /// <summary>Copia de la duración del servicio al reservar (el servicio puede cambiar después).</summary>
    public int DuracionMinutos { get; set; }

    /// <summary>Copia del precio del servicio al reservar; se usa para calcular los ingresos.</summary>
    public decimal Precio { get; set; }

    public EstadoCita Estado { get; set; } = EstadoCita.Pendiente;

    public DateTime FechaCreacion { get; set; }

    public DateTime? FechaCancelacion { get; set; }

    /// <summary>Token de concurrencia: en PostgreSQL se mapea a la columna de sistema xmin (versión de fila).</summary>
    public uint Version { get; set; }
}
