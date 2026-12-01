import Constants from 'expo-constants';

// Dirección por defecto de la API. Se puede cambiar desde la pantalla de inicio de sesión
// (útil cuando cambia la IP de la computadora en la red local).
export const SERVIDOR_POR_DEFECTO = Constants.expoConfig?.extra?.apiUrl ?? 'http://192.168.1.100:5080';

let baseUrl = SERVIDOR_POR_DEFECTO;
let token = null;
let alExpirarSesion = null;

export class ApiError extends Error {
  constructor(status, mensaje, codigo) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }

  get sinConexion() {
    return this.status === 0;
  }
}

export function normalizarServidor(url) {
  let u = (url || '').trim().replace(/\/+$/, '');
  if (u && !/^https?:\/\//i.test(u)) u = `http://${u}`;
  return u;
}

export const api = {
  setServidor(url) { baseUrl = normalizarServidor(url) || SERVIDOR_POR_DEFECTO; },
  getServidor() { return baseUrl; },
  setToken(t) { token = t; },
  getToken() { return token; },
  alExpirarSesion(fn) { alExpirarSesion = fn; },

  get: (ruta) => solicitar('GET', ruta),
  post: (ruta, cuerpo) => solicitar('POST', ruta, cuerpo),
  put: (ruta, cuerpo) => solicitar('PUT', ruta, cuerpo),
  delete: (ruta) => solicitar('DELETE', ruta),
};

/** Comprueba que la API responda en la dirección indicada. */
export async function probarServidor(url) {
  const destino = normalizarServidor(url);
  const control = new AbortController();
  const t = setTimeout(() => control.abort(), 6000);
  try {
    const r = await fetch(`${destino}/salud`, { signal: control.signal });
    return r.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

async function solicitar(metodo, ruta, cuerpo) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), 15000);
  const headers = { Accept: 'application/json' };
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let respuesta;
  try {
    respuesta = await fetch(`${baseUrl}${ruta}`, {
      method: metodo,
      headers,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      signal: control.signal,
    });
  } catch {
    throw new ApiError(0, 'No se pudo conectar con el servidor. Revisa tu conexión a internet o la dirección del servidor.', 'SIN_CONEXION');
  } finally {
    clearTimeout(temporizador);
  }

  if (respuesta.status === 204) return null;

  const texto = await respuesta.text();
  let datos = null;
  try { datos = texto ? JSON.parse(texto) : null; } catch { datos = null; }

  if (!respuesta.ok) {
    if (respuesta.status === 401 && token && alExpirarSesion) alExpirarSesion();
    throw new ApiError(respuesta.status, extraerMensaje(respuesta.status, datos), datos?.codigo);
  }
  return datos;
}

function extraerMensaje(status, datos) {
  if (datos?.mensaje) return datos.mensaje;
  if (datos?.errors) {
    const primero = Object.values(datos.errors).flat()[0];
    if (primero) return primero;
  }
  if (status === 401) return 'Tu sesión expiró. Inicia sesión de nuevo.';
  if (status === 403) return 'No tienes permiso para hacer esto.';
  if (status === 404) return 'No se encontró la información solicitada.';
  return datos?.title || `Error del servidor (${status}).`;
}
