import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../api/client';
import { escuchar, escucharConexion } from '../../services/tiempoReal';
import { Aviso, Cargando, Vacio } from '../../components/ui';
import { colores, espacio, radio, tipografia } from '../../theme';
import { aFechaISO, DIAS_CORTOS, dinero, fechaLarga, hora, hoy, MESES_CORTOS, sumarDias } from '../../utils/fechas';

const DIAS_A_MOSTRAR = 21;

export default function ReservarScreen({ route, navigation }) {
  const { servicio } = route.params;
  const dias = useMemo(() => Array.from({ length: DIAS_A_MOSTRAR }, (_, i) => sumarDias(hoy(), i)), []);
  const [fecha, setFecha] = useState(dias[0]);
  const [disponibilidad, setDisponibilidad] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [enVivo, setEnVivo] = useState(false);
  const [aviso, setAviso] = useState('');

  const cargar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCargando(true);
    setError('');
    try {
      const d = await api.get(`/disponibilidad?servicioId=${servicio.id}&fecha=${aFechaISO(fecha)}`);
      setDisponibilidad(d);
    } catch (e) {
      setError(e.message);
      setDisponibilidad(null);
    } finally {
      setCargando(false);
    }
  }, [servicio.id, fecha]);

  useEffect(() => { cargar(); }, [cargar]);

  // Tiempo real: si otro usuario ocupa o libera un horario de este día, se actualiza la lista.
  useEffect(() => escucharConexion(setEnVivo), []);
  useEffect(() => escuchar('DisponibilidadCambiada', (f) => {
    if (f === aFechaISO(fecha)) {
      cargar(true);
      setAviso('Los horarios se actualizaron porque alguien más reservó o canceló.');
      setTimeout(() => setAviso(''), 4000);
    }
  }), [fecha, cargar]);

  useEffect(() => {
    navigation.setOptions({ title: servicio.nombre });
  }, [navigation, servicio.nombre]);

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={estilos.encabezado}>
        <Text style={tipografia.suave}>{servicio.duracionMinutos} min · {dinero(servicio.precio)}</Text>
        <View style={estilos.vivo}>
          <View style={[estilos.punto, { backgroundColor: enVivo ? colores.exito : colores.gris }]} />
          <Text style={{ fontSize: 12, color: colores.textoSuave }}>{enVivo ? 'En vivo' : 'Sin tiempo real'}</Text>
        </View>
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={estilos.dias}>
          {dias.map((d) => {
            const activo = aFechaISO(d) === aFechaISO(fecha);
            return (
              <Pressable key={aFechaISO(d)} onPress={() => setFecha(d)} style={[estilos.dia, activo && estilos.diaActivo]}>
                <Text style={[estilos.diaSemana, activo && { color: '#fff' }]}>{DIAS_CORTOS[d.getDay()]}</Text>
                <Text style={[estilos.diaNumero, activo && { color: '#fff' }]}>{d.getDate()}</Text>
                <Text style={[estilos.diaSemana, activo && { color: '#fff' }]}>{MESES_CORTOS[d.getMonth()]}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={{ paddingHorizontal: espacio.l }}>
        <Text style={[tipografia.subtitulo, { marginBottom: espacio.s }]}>
          {fechaLarga(fecha).replace(/^./, (c) => c.toUpperCase())}
        </Text>
        {aviso ? <Aviso tipo="info" texto={aviso} icono="flash-outline" /> : null}
        {error ? <Aviso tipo="error" texto={error} /> : null}
      </View>

      {cargando ? (
        <Cargando texto="Buscando horarios…" />
      ) : disponibilidad && (!disponibilidad.abierto || disponibilidad.espacios.length === 0) ? (
        <Vacio icono="close-circle-outline" titulo="Sin horarios" texto={disponibilidad.mensaje ?? 'Prueba con otro día.'} />
      ) : disponibilidad ? (
        <FlatList
          data={disponibilidad.espacios}
          keyExtractor={(e) => e.inicio}
          numColumns={3}
          contentContainerStyle={{ paddingHorizontal: espacio.l - 4, paddingBottom: espacio.xl }}
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [estilos.horario, pressed && { backgroundColor: colores.primarioClaro }]}
              onPress={() => navigation.navigate('Confirmar', { servicio, espacio: item })}
            >
              <Ionicons name="time-outline" size={16} color={colores.primario} />
              <Text style={estilos.horarioTexto}>{hora(item.inicio)}</Text>
            </Pressable>
          )}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  encabezado: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: espacio.l, paddingTop: espacio.m,
  },
  vivo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  punto: { width: 8, height: 8, borderRadius: 4 },
  dias: { paddingHorizontal: espacio.l, paddingVertical: espacio.m, gap: espacio.s },
  dia: {
    width: 58, paddingVertical: 10, borderRadius: radio.m, alignItems: 'center',
    backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.borde,
  },
  diaActivo: { backgroundColor: colores.primario, borderColor: colores.primario },
  diaSemana: { fontSize: 12, color: colores.textoSuave },
  diaNumero: { fontSize: 20, fontWeight: '700', color: colores.texto, marginVertical: 2 },
  horario: {
    flex: 1 / 3, margin: 4, paddingVertical: 14, borderRadius: radio.m, borderWidth: 1, borderColor: colores.borde,
    backgroundColor: colores.superficie, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6,
  },
  horarioTexto: { fontSize: 16, fontWeight: '600', color: colores.primario },
});
