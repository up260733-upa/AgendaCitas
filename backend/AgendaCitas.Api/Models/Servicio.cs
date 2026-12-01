using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.Models;

public class Servicio
{
    public int Id { get; set; }

    [MaxLength(100)]
    public string Nombre { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Descripcion { get; set; }

    public int DuracionMinutos { get; set; }

    public decimal Precio { get; set; }

    public bool Activo { get; set; } = true;

    public ICollection<Cita> Citas { get; set; } = new List<Cita>();
}
