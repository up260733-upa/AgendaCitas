import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';

// Modo sin conexión para el cliente:
//  - Se guarda una copia local de "Mis citas" para consultarla sin internet.
//  - Las cancelaciones hechas sin conexión se guardan en una cola y se envían
//    cuando regresa la conexión; si el servidor las rechaza se informa el conflicto.

const claveCitas = (usuarioId) => `citas_${usuarioId}`;
const claveCola = (usuarioId) => `cola_${usuarioId}`;

async function leer(clave, defecto) {
  try {
    const v = await AsyncStorage.getItem(clave);
    return v ? JSON.parse(v) : defecto;
  } catch {
    return defecto;
  }
}

export async function guardarCitasLocales(usuarioId, citas) {
  await AsyncStorage.setItem(claveCitas(usuarioId), JSON.stringify({ guardado: new Date().toISOString(), citas }));
}

export async function leerCitasLocales(usuarioId) {
  return leer(claveCitas(usuarioId), { guardado: null, citas: [] });
}

export async function leerCola(usuarioId) {
  return leer(claveCola(usuarioId), []);
}

/** Guarda una cancelación pendiente de enviar y marca la cita en la copia local. */
export async function encolarCancelacion(usuarioId, cita) {
  const cola = await leerCola(usuarioId);
  if (!cola.some((a) => a.tipo === 'cancelar' && a.citaId === cita.id)) {
    cola.push({ tipo: 'cancelar', citaId: cita.id, servicio: cita.nombreServicio, inicio: cita.fechaHoraInicio, creada: new Date().toISOString() });
    await AsyncStorage.setItem(claveCola(usuarioId), JSON.stringify(cola));
  }
  const local = await leerCitasLocales(usuarioId);
  local.citas = local.citas.map((c) => (c.id === cita.id ? { ...c, pendienteEnvio: true, puedeCancelar: false } : c));
  await AsyncStorage.setItem(claveCitas(usuarioId), JSON.stringify(local));
}

/** Aplica las marcas de "pendiente de enviar" de la cola sobre una lista de citas. */
export async function marcarPendientes(usuarioId, citas) {
  const cola = await leerCola(usuarioId);
  const ids = new Set(cola.map((a) => a.citaId));
  return citas.map((c) => (ids.has(c.id) ? { ...c, pendienteEnvio: true, puedeCancelar: false } : c));
}

let procesando = false;

/**
 * Envía al servidor las acciones guardadas. Devuelve { enviadas: [], conflictos: [] }.
 * Si sigue sin haber conexión, deja las acciones restantes en la cola.
 */
export async function procesarCola(usuarioId) {
  const resultado = { enviadas: [], conflictos: [] };
  if (procesando) return resultado;
  procesando = true;
  try {
    const cola = await leerCola(usuarioId);
    const restantes = [];
    for (let i = 0; i < cola.length; i++) {
      const accion = cola[i];
      try {
        const cita = await api.put(`/citas/${accion.citaId}/cancelar`);
        resultado.enviadas.push({ accion, cita });
      } catch (e) {
        if (e.sinConexion) {
          restantes.push(...cola.slice(i));
          break;
        }
        resultado.conflictos.push({ accion, mensaje: e.message });
      }
    }
    await AsyncStorage.setItem(claveCola(usuarioId), JSON.stringify(restantes));
  } finally {
    procesando = false;
  }
  return resultado;
}

export async function borrarDatosLocales(usuarioId) {
  await AsyncStorage.multiRemove([claveCitas(usuarioId), claveCola(usuarioId)]);
}
