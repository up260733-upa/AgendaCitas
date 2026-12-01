using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.DTOs;

public record ServicioDto(int Id, string Nombre, string? Descripcion, int DuracionMinutos, decimal Precio, bool Activo);

public record ServicioRequest(
    [Required, StringLength(100, MinimumLength = 2)] string Nombre,
    [StringLength(500)] string? Descripcion,
    [Range(5, 480)] int DuracionMinutos,
    [Range(0, 100000)] decimal Precio,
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
    [Required] DateOnly Fecha,
    [Required, StringLength(200)] string Motivo);

public record EspacioDto(DateTime Inicio, DateTime Fin);

public record DisponibilidadDto(
    int ServicioId,
    DateOnly Fecha,
    bool Abierto,
    string? Mensaje,
    List<EspacioDto> Espacios);
