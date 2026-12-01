import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { parseFecha, hora, fechaLarga } from '../utils/fechas';

// Notificaciones locales: confirmación de reserva, recordatorio antes de la cita,
// cancelación y aviso al administrador cuando entra una reserva (vía SignalR).
// Se programan en el propio teléfono, así que no requieren Firebase ni servicios en la nube.

const CLAVE_RECORDATORIOS = 'recordatorios_citas';
const MINUTOS_RECORDATORIO = 60;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let permisoConcedido = null;

export async function prepararNotificaciones() {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('citas', {
        name: 'Citas',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }
    const actual = await Notifications.getPermissionsAsync();
    let estado = actual.status;
    if (estado !== 'granted') {
      const pedido = await Notifications.requestPermissionsAsync();
      estado = pedido.status;
    }
    permisoConcedido = estado === 'granted';
  } catch {
    permisoConcedido = false;
  }
  return permisoConcedido;
}

async function mostrarAhora(titulo, cuerpo) {
  if (permisoConcedido === false) return;
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title: titulo, body: cuerpo, sound: true },
      trigger: Platform.OS === 'android' ? { channelId: 'citas' } : null,
    });
  } catch {
    // Sin permiso o en web: se ignora.
  }
}

async function leerRecordatorios() {
  try {
    return JSON.parse((await AsyncStorage.getItem(CLAVE_RECORDATORIOS)) || '{}');
  } catch {
    return {};
  }
}

export async function notificarReserva(cita) {
  await mostrarAhora('Cita registrada',
    `${cita.nombreServicio} el ${fechaLarga(cita.fechaHoraInicio)} a las ${hora(cita.fechaHoraInicio)}.`);
  await programarRecordatorio(cita);
}

export async function programarRecordatorio(cita) {
  if (permisoConcedido === false) return;
  const inicio = parseFecha(cita.fechaHoraInicio);
  const cuando = new Date(inicio.getTime() - MINUTOS_RECORDATORIO * 60000);
  if (cuando <= new Date()) return;

  const mapa = await leerRecordatorios();
  if (mapa[cita.id]) return; // ya programado
  try {
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Recordatorio de cita',
        body: `Tu cita de ${cita.nombreServicio} es hoy a las ${hora(cita.fechaHoraInicio)}.`,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: cuando,
        ...(Platform.OS === 'android' ? { channelId: 'citas' } : {}),
      },
    });
    mapa[cita.id] = id;
    await AsyncStorage.setItem(CLAVE_RECORDATORIOS, JSON.stringify(mapa));
  } catch {
    // ignorar
  }
}

export async function quitarRecordatorio(citaId) {
  const mapa = await leerRecordatorios();
  if (!mapa[citaId]) return;
  try { await Notifications.cancelScheduledNotificationAsync(mapa[citaId]); } catch { /* ignorar */ }
  delete mapa[citaId];
  await AsyncStorage.setItem(CLAVE_RECORDATORIOS, JSON.stringify(mapa));
}

export async function notificarCancelacion(cita) {
  await quitarRecordatorio(cita.id);
  await mostrarAhora('Cita cancelada',
    `Se canceló tu cita de ${cita.nombreServicio} del ${fechaLarga(cita.fechaHoraInicio)} a las ${hora(cita.fechaHoraInicio)}.`);
}

/** Sincroniza los recordatorios con la lista de citas del cliente. */
export async function sincronizarRecordatorios(citas) {
  for (const c of citas) {
    if (c.estado === 'Cancelada') await quitarRecordatorio(c.id);
    else if (c.estado === 'Pendiente' || c.estado === 'Confirmada') await programarRecordatorio(c);
  }
}

export async function notificarNuevaReservaAdmin(cita) {
  await mostrarAhora('Nueva reserva',
    `${cita.nombreCliente} reservó ${cita.nombreServicio} el ${fechaLarga(cita.fechaHoraInicio)} a las ${hora(cita.fechaHoraInicio)}.`);
}

export async function limpiarNotificaciones() {
  try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch { /* ignorar */ }
  await AsyncStorage.removeItem(CLAVE_RECORDATORIOS);
}
