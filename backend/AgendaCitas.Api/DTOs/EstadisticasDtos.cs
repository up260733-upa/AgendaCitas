namespace AgendaCitas.Api.DTOs;

public record PeriodoDto(DateOnly Desde, DateOnly Hasta, int DiasLaborables);

/// <summary>Ocupación de una franja (una hora del día o un día de la semana).</summary>
public record OcupacionFranjaDto(
    int Clave,
    string Etiqueta,
    int TotalCitas,
    double PromedioCitas,
    double PorcentajeOcupacion);

public record OcupacionDto(
    PeriodoDto Periodo,
    List<OcupacionFranjaDto> PorHora,
    List<OcupacionFranjaDto> PorDiaSemana,
    string? HoraPico,
    string? DiaPico);

public record ServicioEstadisticaDto(
    int ServicioId,
    string Nombre,
    int TotalSolicitudes,
    int Completadas,
    decimal Ingresos,
    double PorcentajeSolicitudes,
    double PorcentajeIngresos);

public record ServiciosEstadisticaDto(
    PeriodoDto Periodo,
    int TotalSolicitudes,
    decimal IngresosTotales,
    List<ServicioEstadisticaDto> Servicios);

public record TasaDto(
    int? ServicioId,
    string Nombre,
    int TotalCitas,
    int Canceladas,
    int NoAsistio,
    double TasaCancelacion,
    double TasaInasistencia);

public record CancelacionesDto(
    PeriodoDto Periodo,
    TasaDto General,
    List<TasaDto> PorServicio);

public record PrediccionDiaDto(DateOnly Fecha, string NombreDia, double CitasEstimadas, int CitasAgendadas, bool Abierto);

public record PrediccionDto(int SemanasAnalizadas, List<PrediccionDiaDto> Dias);
