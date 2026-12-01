namespace AgendaCitas.Api.Models;

/// <summary>
/// Fila de control de concurrencia: hay una por cada fecha que tiene reservas.
/// Cada reserva modifica la fila de su día, que tiene un token de versión.
/// Si dos clientes reservan el mismo día al mismo tiempo, los dos leen la misma
/// versión; el primero en guardar la cambia y el segundo recibe un conflicto de
/// concurrencia, así que nunca se guardan dos citas empalmadas.
/// </summary>
public class AgendaDia
{
    public DateOnly Fecha { get; set; }

    public int TotalReservas { get; set; }

    /// <summary>Versión de fila (xmin en PostgreSQL).</summary>
    public uint Version { get; set; }
}
