using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.Models;

public class DiaNoLaborable
{
    public int Id { get; set; }

    public DateOnly Fecha { get; set; }

    [MaxLength(200)]
    public string Motivo { get; set; } = string.Empty;
}
