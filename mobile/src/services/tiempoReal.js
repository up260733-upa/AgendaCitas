import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';

// Conexión SignalR con la API. Eventos que envía el servidor:
//  - "DisponibilidadCambiada" (fecha yyyy-MM-dd): un horario se ocupó o se liberó.
//  - "NuevaReserva" (cita): solo administradores.
//  - "CitaCancelada" (cita): solo administradores.

let conexion = null;
const oyentes = new Map(); // evento -> Set(funciones)
const oyentesEstado = new Set();
let conectado = false;

function avisarEstado(valor) {
  conectado = valor;
  oyentesEstado.forEach((fn) => fn(valor));
}

export async function iniciarTiempoReal(servidor, token) {
  await detenerTiempoReal();

  conexion = new HubConnectionBuilder()
    .withUrl(`${servidor}/hubs/agenda`, { accessTokenFactory: () => token })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 20000, 30000])
    .configureLogging(LogLevel.None)
    .build();

  ['DisponibilidadCambiada', 'NuevaReserva', 'CitaCancelada'].forEach((evento) => {
    conexion.on(evento, (dato) => oyentes.get(evento)?.forEach((fn) => fn(dato)));
  });
  conexion.onreconnecting(() => avisarEstado(false));
  conexion.onreconnected(() => avisarEstado(true));
  conexion.onclose(() => avisarEstado(false));

  const actual = conexion;
  const intentar = async (espera) => {
    if (conexion !== actual) return;
    try {
      await actual.start();
      avisarEstado(true);
    } catch {
      // Sin red o servidor apagado: se reintenta cada vez con más espera.
      setTimeout(() => intentar(Math.min(espera * 2, 60000)), espera);
    }
  };
  intentar(3000);
}

export async function detenerTiempoReal() {
  if (!conexion) return;
  const c = conexion;
  conexion = null;
  try { await c.stop(); } catch { /* ignorar */ }
  avisarEstado(false);
}

/** Suscribe una función a un evento. Devuelve la función para cancelar la suscripción. */
export function escuchar(evento, fn) {
  if (!oyentes.has(evento)) oyentes.set(evento, new Set());
  oyentes.get(evento).add(fn);
  return () => oyentes.get(evento)?.delete(fn);
}

export function escucharConexion(fn) {
  oyentesEstado.add(fn);
  fn(conectado);
  return () => oyentesEstado.delete(fn);
}
