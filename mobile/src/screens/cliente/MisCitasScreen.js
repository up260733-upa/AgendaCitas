import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import NetInfo from '@react-native-community/netinfo';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { encolarCancelacion, guardarCitasLocales, leerCitasLocales, marcarPendientes } from '../../services/sinConexion';
import { notificarCancelacion, sincronizarRecordatorios } from '../../services/notificaciones';
import { escuchar } from '../../services/tiempoReal';
import { eventosSync } from '../../services/eventosSync';
import { Aviso, Boton, Cargando, EstadoBadge, Segmentos, Tarjeta, Vacio } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';
import { dinero, fechaConAnio, fechaLarga, hora, parseFecha } from '../../utils/fechas';

const HORAS_MINIMAS = 2;

export default function MisCitasScreen({ navigation }) {
  const { usuario } = useAuth();
  const [citas, setCitas] = useState(null);
  const [vista, setVista] = useState('proximas');
  const [sinConexion, setSinConexion] = useState(null); // fecha de la copia local cuando no hay red
  const [refrescando, setRefrescando] = useState(false);
  const [cancelando, setCancelando] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const lista = await api.get('/citas/mias');
      await guardarCitasLocales(usuario.id, lista);
      setCitas(await marcarPendientes(usuario.id, lista));
      setSinConexion(null);
      sincronizarRecordatorios(lista);
    } catch (e) {
      if (e.sinConexion) {
        const local = await leerCitasLocales(usuario.id);
        setCitas(await marcarPendientes(usuario.id, local.citas));
        setSinConexion(local.guardado ?? 'nunca');
      } else {
        Alert.alert('Error', e.message);
        setCitas((c) => c ?? []);
      }
    }
  }, [usuario.id]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));
  useEffect(() => eventosSync.escuchar(() => cargar()), [cargar]);
  useEffect(() => escuchar('DisponibilidadCambiada', () => cargar()), [cargar]);

  const cancelar = (cita) => {
    const inicio = parseFecha(cita.fechaHoraInicio);
    if (inicio - new Date() < HORAS_MINIMAS * 3600000) {
      Alert.alert('No se puede cancelar', `Solo puedes cancelar con al menos ${HORAS_MINIMAS} horas de anticipación.`);
      return;
    }
    Alert.alert('Cancelar cita', `¿Cancelar ${cita.nombreServicio} del ${fechaLarga(cita.fechaHoraInicio)} a las ${hora(cita.fechaHoraInicio)}?`, [
      { text: 'No', style: 'cancel' },
      { text: 'Sí, cancelar', style: 'destructive', onPress: () => ejecutarCancelacion(cita) },
    ]);
  };

  const ejecutarCancelacion = async (cita) => {
    setCancelando(cita.id);
    const red = await NetInfo.fetch();
    const guardarParaDespues = async () => {
      await encolarCancelacion(usuario.id, cita);
      setCitas((lista) => lista.map((c) => (c.id === cita.id ? { ...c, pendienteEnvio: true, puedeCancelar: false } : c)));
      Alert.alert('Sin conexión', 'La cancelación se guardó y se enviará automáticamente cuando vuelva la conexión.');
    };
    try {
      if (red.isConnected === false) {
        await guardarParaDespues();
        return;
      }
      const actualizada = await api.put(`/citas/${cita.id}/cancelar`);
      notificarCancelacion(actualizada);
      await cargar();
    } catch (e) {
      if (e.sinConexion) await guardarParaDespues();
      else Alert.alert('No se pudo cancelar', e.message);
    } finally {
      setCancelando(null);
    }
  };

  if (citas === null) return <Cargando texto="Cargando tus citas…" />;

  const ahora = new Date();
  const proximas = citas
    .filter((c) => parseFecha(c.fechaHoraFin) >= ahora && (c.estado === 'Pendiente' || c.estado === 'Confirmada'))
    .sort((a, b) => parseFecha(a.fechaHoraInicio) - parseFecha(b.fechaHoraInicio));
  const historial = citas.filter((c) => !proximas.includes(c));
  const datos = vista === 'proximas' ? proximas : historial;

  return (
    <FlatList
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={{ padding: espacio.l }}
      data={datos}
      keyExtractor={(c) => String(c.id)}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await cargar(); setRefrescando(false); }} />}
      ListHeaderComponent={
        <View>
          {sinConexion ? (
            <Aviso tipo="aviso" texto={`Sin conexión. Mostrando la copia guardada${sinConexion !== 'nunca' ? ` (${hora(new Date(sinConexion))})` : ''}.`} />
          ) : null}
          <Segmentos
            opciones={[{ valor: 'proximas', texto: `Próximas (${proximas.length})` }, { valor: 'historial', texto: `Historial (${historial.length})` }]}
            valor={vista}
            onChange={setVista}
          />
        </View>
      }
      ListEmptyComponent={
        <Vacio
          titulo={vista === 'proximas' ? 'No tienes citas próximas' : 'Aún no hay historial'}
          texto={vista === 'proximas' ? 'Reserva una desde el catálogo de servicios.' : undefined}
          accion={vista === 'proximas' ? <Boton titulo="Reservar una cita" pequeno onPress={() => navigation.navigate('ReservarTab')} /> : null}
        />
      }
      renderItem={({ item }) => (
        <Tarjeta>
          <View style={estilos.fila}>
            <View style={{ flex: 1 }}>
              <Text style={tipografia.subtitulo}>{item.nombreServicio}</Text>
              <Text style={[tipografia.suave, { marginTop: 2 }]}>
                {vista === 'proximas' ? fechaLarga(item.fechaHoraInicio) : fechaConAnio(item.fechaHoraInicio)} · {hora(item.fechaHoraInicio)} – {hora(item.fechaHoraFin)}
              </Text>
              <Text style={[tipografia.suave, { marginTop: 2 }]}>{dinero(item.precio)}</Text>
            </View>
            <EstadoBadge estado={item.estado} pendienteEnvio={item.pendienteEnvio} />
          </View>
          {vista === 'proximas' && !item.pendienteEnvio ? (
            item.puedeCancelar ? (
              <Boton titulo="Cancelar cita" variante="peligro" pequeno icono="close-outline" estilo={{ marginTop: espacio.m }}
                cargando={cancelando === item.id} onPress={() => cancelar(item)} />
            ) : (
              <Text style={[tipografia.suave, { marginTop: espacio.m, fontStyle: 'italic' }]}>
                Ya no se puede cancelar (faltan menos de {HORAS_MINIMAS} horas).
              </Text>
            )
          ) : null}
        </Tarjeta>
      )}
    />
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: espacio.m },
});
