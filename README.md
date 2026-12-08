# Agenda Inteligente de Citas

Plataforma para que un negocio de servicios (en los datos de prueba, una barbería) administre sus citas y para que sus clientes reserven desde el celular. Además de guardar citas, analiza el historial y muestra al administrador las horas y días pico, los servicios más solicitados y las tasas de cancelación e inasistencia.

| Parte | Tecnología |
|---|---|
| App móvil | React Native (Expo SDK 58), React Navigation, AsyncStorage, NetInfo, expo-notifications, SignalR |
| API | ASP.NET Core Web API (.NET 10), Entity Framework Core 10, JWT, Swagger, SignalR |
| Base de datos | PostgreSQL 17 con el proveedor Npgsql.EntityFrameworkCore.PostgreSQL |

**Entregables:** el APK (Android) y el IPA (iPhone) están en la sección [Releases](https://github.com/up260733-upa/AgendaCitas/releases) del repositorio. La documentación con el diagrama de la base de datos está en [docs/Documentacion.md](docs/Documentacion.md) y en [Word](docs/Documentacion_AgendaCitas.docx) / [PDF](docs/Documentacion_AgendaCitas.pdf).

```
AgendaCitas/
├── backend/AgendaCitas.Api/    API (.NET + EF Core)
│   ├── Controllers/            Endpoints REST
│   ├── Data/                   DbContext, migraciones y semilla de datos
│   ├── DTOs/                   Objetos de solicitud y respuesta
│   ├── Hubs/                   SignalR (tiempo real)
│   ├── Models/                 Entidades
│   └── Services/               JWT y cálculo de disponibilidad
├── mobile/                     App React Native (Expo)
│   └── src/                    Pantallas, componentes y servicios
├── docs/                       Documentación (Markdown, Word y PDF) y diagrama de la BD
├── scripts/                    Prueba de concurrencia
└── docker-compose.yml          PostgreSQL en Docker (alternativa)
```

## Requisitos

- [.NET SDK 10](https://dotnet.microsoft.com/download) (funciona desde .NET 8 cambiando `TargetFramework`).
- PostgreSQL 17: versión portátil (recomendada, no necesita administrador), instalada como servicio o en Docker.
- Node.js 20 o superior.
- Para el APK: una cuenta gratuita de [Expo](https://expo.dev) (EAS Build).

## 1. Base de datos

### Opción A: PostgreSQL portátil (la que usa este proyecto)

1. Descarga el ZIP de binarios de PostgreSQL 17 para Windows desde <https://www.enterprisedb.com/download-postgresql-binaries> y descomprímelo en `%USERPROFILE%\AgendaCitasDB`, de modo que exista `%USERPROFILE%\AgendaCitasDB\pgsql\bin`. Va fuera de OneDrive porque la sincronización bloquea los archivos de la base de datos.
2. Inicia la base (la primera vez también crea el usuario `agenda` / `agenda123` y la base `agenda_citas`):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\bd-iniciar.ps1
```

Para detenerla: `powershell -ExecutionPolicy Bypass -File scripts\bd-detener.ps1`. Hay que iniciarla otra vez después de reiniciar la computadora.

### Opción B: PostgreSQL instalado como servicio

```powershell
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -c "CREATE USER agenda WITH PASSWORD 'agenda123' CREATEDB;" -c "CREATE DATABASE agenda_citas OWNER agenda;"
```

### Opción C: Docker

`docker compose up -d` en la carpeta raíz (requiere Docker Desktop con WSL).

La cadena de conexión está en `backend/AgendaCitas.Api/appsettings.json` (`ConnectionStrings:Agenda`).

## 2. API

```powershell
cd backend
dotnet tool restore
cd AgendaCitas.Api
dotnet run
```

Al arrancar, la API aplica las migraciones y, si la base está vacía, carga los datos de prueba (seis meses de citas simuladas, unas 1,280 citas). Queda escuchando en `http://0.0.0.0:5080`:

- Swagger: <http://localhost:5080/swagger>
- Desde el celular: `http://IP-DE-TU-PC:5080` (por ejemplo `http://192.168.1.93:5080`)

Comandos útiles de Entity Framework Core (desde `backend/AgendaCitas.Api`):

```powershell
dotnet tool run dotnet-ef migrations add NombreDelCambio -o Data/Migrations   # nueva migración
dotnet tool run dotnet-ef database update                                     # aplicar migraciones
dotnet tool run dotnet-ef database drop -f; dotnet run -- --seed              # borrar y volver a cargar los datos de prueba
```

### Permitir que el celular llegue a la API

El celular y la PC deben estar en la misma red Wi-Fi. Abre el puerto en el firewall de Windows (PowerShell como administrador, una sola vez):

```powershell
New-NetFirewallRule -DisplayName "Agenda Citas API" -Direction Inbound -Protocol TCP -LocalPort 5080 -Action Allow -Profile Private
```

La red Wi-Fi debe estar marcada como **privada** en Windows. Para comprobarlo, abre `http://IP-DE-TU-PC:5080/salud` en el navegador del celular.

## Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@agenda.com | Admin123! |
| Cliente | cliente@agenda.com | Cliente123! |
| Clientes simulados | cliente01@demo.com … cliente45@demo.com | Cliente123! |

## 3. App móvil

```powershell
cd mobile
npm install
npx expo start
```

La dirección de la API por defecto está en `mobile/app.json` → `expo.extra.apiUrl`. También se puede cambiar desde la app, en la pantalla de inicio de sesión (**Servidor → Cambiar**), sin volver a compilar.

### Generar el APK (instalable en el celular)

```powershell
cd mobile
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview
```

EAS compila en la nube y al terminar entrega un enlace para descargar el `.apk`. Ábrelo en el celular (o escanea el QR) e instálalo, aceptando “instalar apps de origen desconocido”. El perfil `preview` de `eas.json` genera un APK, y `app.json` habilita el tráfico HTTP (`usesCleartextTraffic`) para que la app pueda llamar a la API en la red local.

### Instalar en iPhone (sin cuenta de desarrollador de pago)

El perfil `iphone` usa un build personalizado (`mobile/.eas/build/ios-sin-firma.yml`) que compila con Xcode en la nube **sin firmar** y entrega un `.ipa`:

```powershell
cd mobile
npx eas-cli@latest build -p ios --profile iphone
```

El `.ipa` se firma e instala desde Windows con [Sideloadly](https://sideloadly.io) usando un Apple ID gratuito:

1. Instalar iTunes (versión de la página de Apple) y Sideloadly.
2. Conectar el iPhone por cable y tocar “Confiar” en el teléfono.
3. En Sideloadly, arrastrar el `.ipa`, escribir el Apple ID y pulsar **Start**.
4. En el iPhone: Ajustes → General → VPN y gestión de dispositivos → confiar en el Apple ID. Activar el Modo de desarrollador (Ajustes → Privacidad y seguridad) si lo pide.

Con un Apple ID gratuito la firma dura 7 días; después se repite el paso 3. `app.json` permite HTTP (`NSAllowsArbitraryLoads`) para llegar a la API en la red local.

## Endpoints principales

| Método y ruta | Descripción | Acceso |
|---|---|---|
| `POST /auth/registro`, `POST /auth/login` | Registro e inicio de sesión (devuelven JWT) | Público |
| `GET/PUT /auth/perfil` | Ver y editar el perfil | Autenticado |
| `GET /servicios` | Servicios activos (`?incluirInactivos=true` para el admin) | Autenticado |
| `POST /servicios`, `PUT /servicios/{id}`, `DELETE /servicios/{id}` | Alta, edición y desactivación | Administrador |
| `GET/PUT /horarios` | Horario de atención por día | GET autenticado / PUT admin |
| `GET/POST/DELETE /dias-no-laborables` | Días no laborables | GET autenticado / resto admin |
| `GET /disponibilidad?servicioId&fecha` | Espacios libres de un servicio en una fecha | Autenticado |
| `POST /citas` | Crear una cita validando empalmes y concurrencia | Cliente |
| `GET /citas/mias` | Citas del usuario | Cliente |
| `PUT /citas/{id}/cancelar` | Cancelar (mínimo 2 h antes para el cliente) | Cliente o administrador |
| `GET /citas?desde&hasta&estado` | Todas las citas con filtros | Administrador |
| `PUT /citas/{id}/estado` | Confirmada, Completada, NoAsistio o Cancelada | Administrador |
| `GET /estadisticas/ocupacion` | Ocupación por hora y por día | Administrador |
| `GET /estadisticas/servicios` | Servicios más solicitados e ingresos | Administrador |
| `GET /estadisticas/cancelaciones` | Tasas de cancelación e inasistencia | Administrador |
| `GET /estadisticas/prediccion` | Demanda estimada de los próximos 7 días | Administrador |
| `/hubs/agenda` | Hub de SignalR (tiempo real) | Autenticado |

## Prueba de concurrencia

Con la API encendida:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\prueba-concurrencia.ps1
```

Dos clientes envían al mismo tiempo la reserva del mismo horario: una responde `201` y la otra `409`.

## Guion de demostración (desde el celular)

1. Iniciar sesión como `cliente@agenda.com` → **Reservar** → elegir servicio, día y horario → **Confirmar reserva**. Aparece la notificación de confirmación.
2. **Mis citas** → la cita aparece en *Próximas*; cancelar otra cita para mostrar la regla de 2 horas.
3. Cerrar sesión y entrar como `admin@agenda.com` → **Agenda** muestra la reserva (y llega el aviso en tiempo real si el admin ya estaba conectado en otro celular).
4. Abrir una cita de hoy que ya pasó → **Marcar como completada** o **no asistió**.
5. **Negocio** → editar un servicio o el horario.
6. **Estadísticas** → horas y días pico, servicios más solicitados, cancelaciones y predicción.

Más detalles técnicos en [docs/Documentacion.md](docs/Documentacion.md).
