using System.ComponentModel.DataAnnotations;

namespace AgendaCitas.Api.DTOs;

public record CrearCitaRequest(
    [Range(1, int.MaxValue, ErrorMessage = "Elige un servicio.")] int ServicioId,
    [Required(ErrorMessage = "Elige la fecha y hora.")] DateTime FechaHoraInicio);

public record CambiarEstadoRequest([Required(ErrorMessage = "Indica el estado.")] string Estado);

public record CitaDto(
    int Id,
    int UsuarioId,
    string NombreCliente,
    string? TelefonoCliente,
    int ServicioId,
    string NombreServicio,
    DateTime FechaHoraInicio,
    DateTime FechaHoraFin,
    int DuracionMinutos,
    decimal Precio,
    string Estado,
    DateTime FechaCreacion,
    DateTime? FechaCancelacion,
    bool PuedeCancelar);

public record ErrorDto(string Mensaje, string? Codigo = null);
