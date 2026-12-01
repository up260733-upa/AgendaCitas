using System.Security.Claims;
using AgendaCitas.Api.DTOs;
using AgendaCitas.Api.Models;
using Microsoft.AspNetCore.Mvc;

namespace AgendaCitas.Api.Controllers;

[ApiController]
[Produces("application/json")]
public abstract class BaseApiController : ControllerBase
{
    protected int UsuarioId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    protected bool EsAdmin => User.IsInRole(nameof(Rol.Administrador));

    protected ObjectResult Error(int status, string mensaje, string? codigo = null) =>
        StatusCode(status, new ErrorDto(mensaje, codigo));
}
