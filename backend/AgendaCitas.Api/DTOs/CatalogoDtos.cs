using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.DTOs;

public record ServicioDto(int Id, string Nombre, string? Descripcion, int DuracionMinutos, decimal Precio, bool Activo);

public record ServicioRequest(
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(100, MinimumLength = 2, ErrorMessage = "El nombre debe tener entre 2 y 100 caracteres.")] string Nombre,
    [StringLength(500, ErrorMessage = "La descripción es demasiado larga.")] string? Descripcion,
    [Range(5, 480, ErrorMessage = "La duración debe estar entre 5 y 480 minutos.")] int DuracionMinutos,
    [Range(0, 100000, ErrorMessage = "El precio debe estar entre 0 y 100,000.")] decimal Precio,
    bool Activo = true);

/// <summary>Horario de un día. DiaSemana: 0 = domingo ... 6 = sábado. Horas en formato "HH:mm".</summary>
public record HorarioDto(int DiaSemana, string NombreDia, bool Abierto, string? HoraApertura, string? HoraCierre);

public record HorarioDiaRequest(
    [Range(0, 6)] int DiaSemana,
    bool Abierto,
    string? HoraApertura,
    string? HoraCierre);

public record DiaNoLaborableDto(int Id, DateOnly Fecha, string Motivo);

public record DiaNoLaborableRequest(
    [Required(ErrorMessage = "La fecha es obligatoria.")] DateOnly Fecha,
    [Required(ErrorMessage = "El motivo es obligatorio.")]
    [StringLength(200, ErrorMessage = "El motivo es demasiado largo.")] string Motivo);

public record EspacioDto(DateTime Inicio, DateTime Fin);

public record DisponibilidadDto(
    int ServicioId,
    DateOnly Fecha,
    bool Abierto,
    string? Mensaje,
    List<EspacioDto> Espacios);
