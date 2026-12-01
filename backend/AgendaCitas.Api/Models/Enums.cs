namespace AgendaCitas.Api.Models;

public enum Rol
{
    Cliente = 0,
    Administrador = 1
}

public enum EstadoCita
{
    Pendiente = 0,
    Confirmada = 1,
    Completada = 2,
    Cancelada = 3,
    NoAsistio = 4
}
