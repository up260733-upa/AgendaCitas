using AgendaCitas.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace AgendaCitas.Api.Data;

/// <summary>
/// Carga datos de prueba: usuarios, servicios, horarios, días no laborables y varios
/// meses de citas simuladas con patrones reconocibles para el módulo de análisis:
///  - Los sábados y viernes tienen mucha más demanda; los lunes son el día más flojo.
///  - Hay dos horas pico: la comida (13–15 h) y la salida del trabajo (18–20 h).
///  - "Corte de cabello" es el servicio más pedido; "Tinte" deja más dinero por cita.
///  - "Tinte" y "Tratamiento capilar" tienen más cancelaciones; los lunes hay más inasistencias.
/// Usa una semilla fija, así que los datos salen iguales cada vez que se generan.
/// </summary>
public static class DataSeeder
{
    public const string PasswordAdmin = "Admin123!";
    public const string PasswordCliente = "Cliente123!";

    public static async Task SeedAsync(AppDbContext db, ILogger logger, int mesesHistorial = 4, CancellationToken ct = default)
    {
        if (await db.Usuarios.AnyAsync(ct))
        {
            logger.LogInformation("La base de datos ya tiene datos; no se cargó la semilla.");
            return;
        }

        var rnd = new Random(2026);
        var ahora = DateTime.Now;
        var hoy = DateOnly.FromDateTime(ahora);

        // ---------- Usuarios ----------
        var hashCliente = BCrypt.Net.BCrypt.HashPassword(PasswordCliente);
        var admin = new Usuario
        {
            Nombre = "Administrador", Correo = "admin@agenda.com", Rol = Rol.Administrador,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(PasswordAdmin), Telefono = "4491234567",
            FechaRegistro = ahora.AddMonths(-mesesHistorial - 1)
        };
        var clienteDemo = new Usuario
        {
            Nombre = "Cliente Demo", Correo = "cliente@agenda.com", Rol = Rol.Cliente,
            PasswordHash = hashCliente, Telefono = "4497654321",
            FechaRegistro = ahora.AddMonths(-mesesHistorial)
        };

        string[] nombres = ["Luis", "Ana", "Carlos", "María", "Jorge", "Sofía", "Miguel", "Valeria", "Diego", "Fernanda",
            "Andrés", "Camila", "Ricardo", "Daniela", "Alejandro", "Paola", "Emilio", "Regina", "Raúl", "Ximena"];
        string[] apellidos = ["García", "Hernández", "López", "Martínez", "González", "Pérez", "Rodríguez", "Sánchez",
            "Ramírez", "Torres", "Flores", "Rivera", "Gómez", "Díaz", "Cruz", "Morales"];

        var clientes = new List<Usuario> { clienteDemo };
        for (var i = 1; i <= 45; i++)
        {
            clientes.Add(new Usuario
            {
                Nombre = $"{nombres[rnd.Next(nombres.Length)]} {apellidos[rnd.Next(apellidos.Length)]}",
                Correo = $"cliente{i:00}@demo.com",
                Rol = Rol.Cliente,
                PasswordHash = hashCliente,
                Telefono = $"449{rnd.Next(1000000, 9999999)}",
                FechaRegistro = ahora.AddDays(-rnd.Next(30, 30 * (mesesHistorial + 2)))
            });
        }
        db.Usuarios.Add(admin);
        db.Usuarios.AddRange(clientes);

        // ---------- Servicios ----------
        var corte = new Servicio { Nombre = "Corte de cabello", Descripcion = "Corte clásico o moderno con lavado.", DuracionMinutos = 30, Precio = 150 };
        var corteBarba = new Servicio { Nombre = "Corte y barba", Descripcion = "Corte de cabello más arreglo completo de barba.", DuracionMinutos = 60, Precio = 250 };
        var barba = new Servicio { Nombre = "Arreglo de barba", Descripcion = "Perfilado y recorte de barba con toalla caliente.", DuracionMinutos = 30, Precio = 110 };
        var infantil = new Servicio { Nombre = "Corte infantil", Descripcion = "Para menores de 12 años.", DuracionMinutos = 30, Precio = 120 };
        var afeitado = new Servicio { Nombre = "Afeitado clásico", Descripcion = "Afeitado con navaja y toalla caliente.", DuracionMinutos = 30, Precio = 140 };
        var tinte = new Servicio { Nombre = "Tinte", Descripcion = "Coloración completa o cubrimiento de canas.", DuracionMinutos = 90, Precio = 450 };
        var tratamiento = new Servicio { Nombre = "Tratamiento capilar", Descripcion = "Hidratación profunda y masaje.", DuracionMinutos = 60, Precio = 300 };
        var facial = new Servicio { Nombre = "Mascarilla facial", Descripcion = "Servicio descontinuado (ejemplo de servicio inactivo).", DuracionMinutos = 30, Precio = 180, Activo = false };
        var servicios = new[] { corte, corteBarba, barba, infantil, afeitado, tinte, tratamiento, facial };
        db.Servicios.AddRange(servicios);

        // Probabilidad de que se pida cada servicio y su tasa de cancelación.
        var demanda = new (Servicio S, double Peso, double Cancelacion)[]
        {
            (corte, 38, 0.07), (corteBarba, 22, 0.08), (barba, 12, 0.09), (infantil, 10, 0.10),
            (afeitado, 7, 0.08), (tinte, 6, 0.20), (tratamiento, 5, 0.17)
        };
        var pesoTotal = demanda.Sum(x => x.Peso);

        // ---------- Horario ----------
        var horarios = new List<HorarioAtencion>
        {
            new() { DiaSemana = DayOfWeek.Monday, HoraApertura = new(10, 0), HoraCierre = new(20, 0) },
            new() { DiaSemana = DayOfWeek.Tuesday, HoraApertura = new(10, 0), HoraCierre = new(20, 0) },
            new() { DiaSemana = DayOfWeek.Wednesday, HoraApertura = new(10, 0), HoraCierre = new(20, 0) },
            new() { DiaSemana = DayOfWeek.Thursday, HoraApertura = new(10, 0), HoraCierre = new(20, 0) },
            new() { DiaSemana = DayOfWeek.Friday, HoraApertura = new(10, 0), HoraCierre = new(21, 0) },
            new() { DiaSemana = DayOfWeek.Saturday, HoraApertura = new(9, 0), HoraCierre = new(18, 0) }
            // Domingo: cerrado
        };
        db.HorariosAtencion.AddRange(horarios);

        // ---------- Días no laborables (festivos de México dentro y alrededor del periodo) ----------
        var inicioHistorial = hoy.AddMonths(-mesesHistorial);
        var festivos = new List<DiaNoLaborable>();
        foreach (var anio in new[] { hoy.Year - 1, hoy.Year, hoy.Year + 1 })
        {
            festivos.Add(new() { Fecha = new DateOnly(anio, 1, 1), Motivo = "Año Nuevo" });
            festivos.Add(new() { Fecha = PrimerLunes(anio, 2), Motivo = "Día de la Constitución" });
            festivos.Add(new() { Fecha = TercerLunes(anio, 3), Motivo = "Natalicio de Benito Juárez" });
            festivos.Add(new() { Fecha = new DateOnly(anio, 5, 1), Motivo = "Día del Trabajo" });
            festivos.Add(new() { Fecha = new DateOnly(anio, 9, 16), Motivo = "Día de la Independencia" });
            festivos.Add(new() { Fecha = new DateOnly(anio, 11, 2), Motivo = "Día de Muertos" });
            festivos.Add(new() { Fecha = TercerLunes(anio, 11), Motivo = "Día de la Revolución" });
            festivos.Add(new() { Fecha = new DateOnly(anio, 12, 25), Motivo = "Navidad" });
        }
        festivos = festivos.Where(f => f.Fecha >= inicioHistorial.AddDays(-30) && f.Fecha <= hoy.AddDays(400))
            .GroupBy(f => f.Fecha).Select(g => g.First()).ToList();
        db.DiasNoLaborables.AddRange(festivos);
        var fechasCerradas = festivos.Select(f => f.Fecha).ToHashSet();

        // ---------- Citas simuladas ----------
        var citas = new List<Cita>();
        var agenda = new Dictionary<DateOnly, int>();

        // Demanda base por día de la semana (probabilidad de ocupar cada espacio de 30 min).
        var demandaDia = new Dictionary<DayOfWeek, double>
        {
            [DayOfWeek.Monday] = 0.22, [DayOfWeek.Tuesday] = 0.30, [DayOfWeek.Wednesday] = 0.34,
            [DayOfWeek.Thursday] = 0.40, [DayOfWeek.Friday] = 0.58, [DayOfWeek.Saturday] = 0.85
        };
        static double FactorHora(int hora) => hora switch
        {
            < 11 => 0.45,
            < 13 => 0.75,
            < 15 => 1.25,   // pico de la comida
            < 18 => 0.70,
            _ => 1.35       // pico de la salida del trabajo
        };

        var ultimoDia = hoy.AddDays(14);
        for (var fecha = inicioHistorial; fecha <= ultimoDia; fecha = fecha.AddDays(1))
        {
            var horario = horarios.FirstOrDefault(h => h.DiaSemana == fecha.DayOfWeek);
            if (horario is null || fechasCerradas.Contains(fecha)) continue;

            var esFuturo = fecha > hoy;
            // Para el futuro la agenda está menos llena (aún no reservan todos) y se deja hueco para la demo.
            var factorFuturo = esFuturo ? Math.Max(0.15, 0.6 - (fecha.DayNumber - hoy.DayNumber) * 0.04) : 1.0;

            var cursor = fecha.ToDateTime(horario.HoraApertura);
            var cierre = fecha.ToDateTime(horario.HoraCierre);

            while (cursor < cierre)
            {
                var p = demandaDia[fecha.DayOfWeek] * FactorHora(cursor.Hour) * factorFuturo;
                if (rnd.NextDouble() >= p) { cursor = cursor.AddMinutes(30); continue; }

                var (servicio, _, tasaCancel) = Elegir(demanda, pesoTotal, rnd);
                var fin = cursor.AddMinutes(servicio.DuracionMinutos);
                if (fin > cierre) { cursor = cursor.AddMinutes(30); continue; }

                var cliente = clientes[rnd.Next(clientes.Count)];
                var creada = cursor.AddDays(-rnd.Next(1, 12)).AddHours(-rnd.Next(0, 10));
                if (creada > ahora) creada = ahora.AddHours(-rnd.Next(1, 48));

                var cita = new Cita
                {
                    Usuario = cliente, Servicio = servicio,
                    FechaHoraInicio = cursor, FechaHoraFin = fin,
                    DuracionMinutos = servicio.DuracionMinutos, Precio = servicio.Precio,
                    FechaCreacion = creada
                };

                if (rnd.NextDouble() < tasaCancel)
                {
                    cita.Estado = EstadoCita.Cancelada;
                    var maxHoras = Math.Max(3, (cursor - creada).TotalHours - 2);
                    var cancelada = creada.AddHours(rnd.NextDouble() * maxHoras);
                    cita.FechaCancelacion = cancelada > ahora ? ahora.AddMinutes(-rnd.Next(10, 600)) : cancelada;
                    // Una cancelación libera el espacio, así que no se avanza el cursor.
                    citas.Add(cita);
                    cursor = cursor.AddMinutes(30);
                    continue;
                }

                if (fin <= ahora)
                {
                    var tasaNoShow = fecha.DayOfWeek == DayOfWeek.Monday ? 0.11 : 0.05;
                    cita.Estado = rnd.NextDouble() < tasaNoShow ? EstadoCita.NoAsistio : EstadoCita.Completada;
                    // Las citas de hoy que ya pasaron se dejan confirmadas para que el administrador las marque en la demo.
                    if (fecha == hoy) cita.Estado = EstadoCita.Confirmada;
                }
                else
                {
                    cita.Estado = rnd.NextDouble() < 0.6 ? EstadoCita.Confirmada : EstadoCita.Pendiente;
                }

                citas.Add(cita);
                agenda[fecha] = agenda.GetValueOrDefault(fecha) + 1;
                cursor = fin;
            }
        }

        db.Citas.AddRange(citas);
        db.AgendaDias.AddRange(agenda.Select(a => new AgendaDia { Fecha = a.Key, TotalReservas = a.Value }));

        await db.SaveChangesAsync(ct);
        logger.LogInformation("Semilla cargada: {Usuarios} usuarios, {Servicios} servicios, {Citas} citas.",
            clientes.Count + 1, servicios.Length, citas.Count);
    }

    private static (Servicio, double, double) Elegir((Servicio S, double Peso, double Cancelacion)[] opciones, double total, Random rnd)
    {
        var r = rnd.NextDouble() * total;
        foreach (var o in opciones)
        {
            if (r < o.Peso) return o;
            r -= o.Peso;
        }
        return opciones[0];
    }

    private static DateOnly PrimerLunes(int anio, int mes)
    {
        var d = new DateOnly(anio, mes, 1);
        while (d.DayOfWeek != DayOfWeek.Monday) d = d.AddDays(1);
        return d;
    }

    private static DateOnly TercerLunes(int anio, int mes) => PrimerLunes(anio, mes).AddDays(14);
}
