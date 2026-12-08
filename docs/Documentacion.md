# Agenda Inteligente de Citas: documentación técnica

## 1. Motor de base de datos: PostgreSQL

Elegí **PostgreSQL 17** (versión portátil, sin instalador ni permisos de administrador) con el proveedor `Npgsql.EntityFrameworkCore.PostgreSQL` por estas razones:

- Es gratuito y de código abierto, corre en Windows sin licencias y también en Docker.
- Su proveedor de EF Core es de los más completos: traduce a SQL `GroupBy`, `Count` con condición, `Sum` y las funciones de fecha (`Hour`, `DayOfWeek`, `Date`), así que todas las estadísticas se calculan dentro de la base de datos.
- Tiene una columna de sistema, `xmin`, que cambia cada vez que se modifica una fila. EF Core la usa como **token de versión de fila** sin agregar columnas ni triggers, y con ella se resuelve el control de concurrencia.
- Soporta restricciones `CHECK`, índices únicos y llaves foráneas, que se configuran desde el modelo con Fluent API.

## 2. Diagrama de la base de datos

![Diagrama de la base de datos](diagrama-bd.png)

<details><summary>Código del diagrama (mermaid)</summary>

```mermaid
erDiagram
    Usuarios ||--o{ Citas : "reserva"
    Servicios ||--o{ Citas : "se agenda en"

    Usuarios {
        int Id PK
        varchar Nombre
        varchar Correo UK
        varchar PasswordHash
        varchar Telefono
        varchar Rol "Cliente | Administrador"
        timestamp FechaRegistro
        varchar TokenNotificaciones
    }
    Servicios {
        int Id PK
        varchar Nombre
        varchar Descripcion
        int DuracionMinutos "CHECK > 0"
        numeric Precio "CHECK >= 0"
        bool Activo "índice"
    }
    Citas {
        int Id PK
        int UsuarioId FK
        int ServicioId FK
        timestamp FechaHoraInicio "índice"
        timestamp FechaHoraFin "CHECK > inicio"
        int DuracionMinutos
        numeric Precio
        varchar Estado "índice"
        timestamp FechaCreacion
        timestamp FechaCancelacion
        xid xmin "versión de fila"
    }
    HorariosAtencion {
        int Id PK
        int DiaSemana UK "0 = domingo"
        time HoraApertura
        time HoraCierre "CHECK > apertura"
    }
    DiasNoLaborables {
        int Id PK
        date Fecha UK
        varchar Motivo
    }
    AgendaDias {
        date Fecha PK
        int TotalReservas
        xid xmin "versión de fila"
    }
```

</details>

**Relaciones:** `Usuarios 1 — N Citas` y `Servicios 1 — N Citas`, configuradas con Fluent API (`HasOne / WithMany / HasForeignKey`) y `DeleteBehavior.Restrict`, para que no se pueda borrar un usuario o servicio que tenga citas. Los servicios no se borran: se desactivan.

**Índices:** `Citas(FechaHoraInicio)`, `Citas(UsuarioId, FechaHoraInicio)`, `Citas(Estado)`, `Usuarios(Correo)` (único), `Servicios(Activo)`, `HorariosAtencion(DiaSemana)` (único) y `DiasNoLaborables(Fecha)` (único).

**Copia de precio y duración en la cita:** `Citas.Precio` y `Citas.DuracionMinutos` guardan los valores del servicio en el momento de reservar. Si el administrador cambia el precio después, los ingresos históricos no se alteran.

**Migraciones:** el esquema se genera con Code First. La migración está en `backend/AgendaCitas.Api/Data/Migrations` y la API la aplica al arrancar (`Database.MigrateAsync()`).

## 3. Control de concurrencia (evitar dos reservas del mismo horario)

1. `POST /citas` lee **primero** la fila `AgendaDias` de esa fecha, con su versión (`xmin`).
2. Después calcula la disponibilidad del día y comprueba que el horario pedido siga libre.
3. Incrementa `TotalReservas` (o crea la fila si es la primera reserva del día) y guarda la cita y la fila del día en una sola transacción (`SaveChangesAsync`). EF Core genera `UPDATE "AgendaDias" ... WHERE "Fecha" = @f AND xmin = @versionLeida`.
4. Si otra reserva del mismo día se guardó después del paso 1, `xmin` ya cambió, el `UPDATE` no afecta ninguna fila y EF Core lanza `DbUpdateConcurrencyException`. Si las dos solicitudes intentaban crear la fila del día, la segunda choca con la llave primaria. En ambos casos la transacción se revierte y la cita no se guarda.
5. La API espera unos milisegundos al azar y vuelve a validar (hasta 6 intentos). Si el horario ya está ocupado responde **409 Conflict** con el código `HORARIO_OCUPADO`, y la app pide al cliente elegir otro.

**Por qué importa el orden del paso 1 y el 2:** si la versión se leyera *después* de validar la disponibilidad, otra reserva podría guardarse justo entre las dos lecturas. La versión leída ya sería la nueva y el guardado pasaría sin conflicto, dejando dos citas empalmadas. Este error se detectó en las pruebas con 10 reservas simultáneas (entraron 2) y se corrigió con el orden actual. Con la versión leída primero, solo hay dos casos: la otra reserva se guardó antes (y la consulta de disponibilidad ya la ve) o después (y la versión cambia).

**Pruebas realizadas:** 10 clientes reservando el mismo horario al mismo tiempo, repetido en 6 días distintos, dan siempre exactamente un `201` y nueve `409`. Cinco reservas simultáneas de horarios distintos del mismo día entran todas. Una consulta SQL de empalmes sobre toda la tabla `Citas` devuelve 0.

Las citas también tienen `xmin` como token de versión, de modo que si el cliente cancela y el administrador cambia el estado de la misma cita a la vez, el segundo recibe un 409 en lugar de sobrescribir el cambio.

El script `scripts/prueba-concurrencia.ps1` lanza dos reservas simultáneas del mismo horario para demostrarlo.

## 4. Disponibilidad

Para un servicio y una fecha, `DisponibilidadService`:

1. Descarta fechas pasadas, días no laborables, días sin horario y fechas a más de 60 días.
2. Recorre el horario del día en intervalos de 30 minutos (configurable en `Agenda:IntervaloMinutos`).
3. Propone cada inicio cuyo fin (inicio + duración del servicio) no pase del cierre y que no se empalme con una cita no cancelada (`inicio < finOcupada && fin > inicioOcupada`).

El negocio atiende **una cita a la vez** (un solo prestador).

## 5. Análisis de datos implementado

Todas las cifras se calculan en el backend con consultas LINQ asíncronas que EF Core traduce a `GROUP BY`, `COUNT` y `SUM` en PostgreSQL. Por defecto se analizan los últimos 90 días; la app permite cambiar a 30 días o 6 meses.

### 5.1 Horas y días pico (`GET /estadisticas/ocupacion`)

- **Consulta agregada:** citas no canceladas del periodo agrupadas por `FechaHoraInicio.Hour` y por `FechaHoraInicio.DayOfWeek`, con `Count()` y `Sum(DuracionMinutos)`.
- **Ocupación por hora** = minutos reservados que empiezan en esa hora ÷ (días que el negocio abrió a esa hora × 60).
- **Ocupación por día de la semana** = minutos reservados ese día ÷ minutos de atención de todos los días de ese tipo en el periodo (descontando días no laborables).
- También devuelve el promedio de citas por hora y por día, y señala la hora y el día pico.

### 5.2 Servicios más solicitados e ingresos (`GET /estadisticas/servicios`)

- Agrupa por servicio: total de citas no canceladas, cuántas se completaron e **ingresos** = `Sum(Precio)` de las completadas.
- Calcula el porcentaje de citas y el porcentaje de ingresos que aporta cada servicio.

### 5.3 Cancelación e inasistencia (`GET /estadisticas/cancelaciones`)

- **Tasa de cancelación** = canceladas ÷ total de citas del periodo.
- **Tasa de inasistencia** = “no asistió” ÷ citas que no se cancelaron.
- Se calculan en general y por servicio con `Count(c => condición)` dentro del `GroupBy`.

### 5.4 Predicción (opcional, `GET /estadisticas/prediccion`)

Para cada uno de los próximos 7 días estima la demanda como el promedio de citas del mismo día de la semana en las últimas 8 semanas (solo días abiertos), y lo compara con las citas ya agendadas.

### 5.5 Datos de prueba

`Data/DataSeeder.cs` genera, con una semilla aleatoria fija (siempre los mismos datos), seis meses de historial (unas 1,280 citas) y dos semanas de citas futuras con patrones reconocibles:

| Patrón | Cómo se simula |
|---|---|
| Sábados y viernes más llenos, lunes flojos | Probabilidad base de ocupar cada espacio: lunes 0.28 … viernes 0.70, sábado 0.95 |
| Picos a la hora de comida (13–15 h) y a la salida del trabajo (18–20 h) | Multiplicador por hora: 1.25 y 1.35 contra 0.45 en la mañana |
| “Corte de cabello” es el más pedido; “Tinte” deja más dinero por cita | Pesos de demanda por servicio y precios distintos |
| Tinte y tratamiento capilar se cancelan más | Tasa de cancelación de 20–24 % contra 7–10 % en los demás |
| Más inasistencias los lunes | 11 % los lunes contra 5 % los demás días |
| Festivos sin citas | Días no laborables oficiales de México |

Las citas de hoy que ya pasaron quedan como *Confirmada* para que en la demostración el administrador las marque como completadas o no asistió.

## 6. Funciones opcionales implementadas

- **Tiempo real con SignalR** (`/hubs/agenda`): cuando un horario se ocupa o se libera, la pantalla de horarios de los demás clientes se actualiza sola (“En vivo”). El administrador recibe el aviso de cada nueva reserva o cancelación en la agenda y como notificación.
- **Notificaciones:** confirmación al reservar, recordatorio programado una hora antes de la cita, aviso de cancelación y aviso al administrador de nuevas reservas.
- **Modo sin conexión:** la app guarda en AsyncStorage una copia de “Mis citas” y la muestra sin internet. Una cancelación hecha sin conexión se guarda en una cola y se envía sola al volver la red; si el servidor la rechaza (por ejemplo, porque ya faltan menos de 2 horas), la app avisa del conflicto.

## 7. Limitaciones

- **Un solo prestador:** la agenda admite una cita a la vez. Un negocio con varios barberos necesitaría una tabla de empleados y calcular la disponibilidad por empleado.
- **Ocupación por hora aproximada:** los minutos de una cita se asignan a la hora en que empieza. Una cita de 90 minutos que inicia a las 13:00 cuenta completa para las 13 h y nada para las 14 h.
- **Datos simulados:** los patrones del análisis salen del generador de datos; con un negocio real habría que acumular historial antes de sacar conclusiones.
- **Predicción simple:** es un promedio móvil por día de la semana. No considera tendencia, temporada, festivos especiales ni clima.
- **Ingresos:** solo cuentan las citas marcadas como completadas. Si el administrador no actualiza los estados, los ingresos salen por debajo de lo real.
- **Zona horaria:** las fechas se guardan en hora local del negocio, sin zona horaria. Basta para un negocio en una sola ciudad.
- **Notificaciones locales:** se programan en el propio celular. No se usa el servicio push remoto (Firebase/Expo Push), porque requiere cuentas y credenciales en la nube que el proyecto no pide. Por eso el aviso al administrador solo llega mientras la app está abierta o en segundo plano con la conexión SignalR activa.
- **Red local:** sin hosting, el celular debe estar en la misma Wi-Fi que la PC donde corre la API, y la API usa HTTP sin cifrar. En producción habría que publicarla con HTTPS.
- **Seguridad:** la clave JWT de `appsettings.json` es de desarrollo y debe cambiarse (o pasarse por variable de entorno) antes de publicar.
