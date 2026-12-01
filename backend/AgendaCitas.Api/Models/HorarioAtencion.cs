namespace AgendaCitas.Api.Models;

/// <summary>
/// Horario de atención de un día de la semana.
/// Si un día no tiene registro, el negocio está cerrado ese día.
/// </summary>
public class HorarioAtencion
{
    public int Id { get; set; }

    public DayOfWeek DiaSemana { get; set; }

    public TimeOnly HoraApertura { get; set; }

    public TimeOnly HoraCierre { get; set; }
}
