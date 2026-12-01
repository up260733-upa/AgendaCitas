import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../api/client';
import { escuchar } from '../../services/tiempoReal';
import { Aviso, Cargando, EstadoBadge, Segmentos, Tarjeta, Vacio } from '../../components/ui';
import { colores, espacio, radio, tipografia } from '../../theme';
import { aFechaISO, dinero, fechaCorta, fechaLarga, hora, hoy, inicioSemana, mismoDia, parseFecha, sumarDias } from '../../utils/fechas';

export default function AgendaScreen({ navigation }) {
  const [modo, setModo] = useState('dia');
  const [fecha, setFecha] = useState(hoy());
  const [citas, setCitas] = useState(null);
  const [error, setError] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  const [aviso, setAviso] = useState('');

  const rango = useMemo(() => {
    if (modo === 'dia') return { desde: fecha, hasta: fecha };
    const lunes = inicioSemana(fecha);
    return { desde: lunes, hasta: sumarDias(lunes, 6) };
  }, [modo, fecha]);

  const cargar = useCallback(async () => {
    try {
      setError('');
      setCitas(await api.get(`/citas?desde=${aFechaISO(rango.desde)}&hasta=${aFechaISO(rango.hasta)}`));
    } catch (e) {
      setError(e.message);
      setCitas((c) => c ?? []);
    }
  }, [rango]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  // Aviso en tiempo real de nuevas reservas y cancelaciones.
  useEffect(() => {
    const quitar1 = escuchar('NuevaReserva', (c) => {
      setAviso(`Nueva reserva: ${c.nombreCliente} · ${c.nombreServicio} · ${fechaCorta(c.fechaHoraInicio)} ${hora(c.fechaHoraInicio)}`);
      cargar();
    });
    const quitar2 = escuchar('CitaCancelada', (c) => {
      setAviso(`Cancelación: ${c.nombreCliente} · ${fechaCorta(c.fechaHoraInicio)} ${hora(c.fechaHoraInicio)}`);
      cargar();
    });
    return () => { quitar1(); quitar2(); };
  }, [cargar]);

  const mover = (dir) => setFecha((f) => sumarDias(f, dir * (modo === 'dia' ? 1 : 7)));

  const secciones = useMemo(() => {
    if (!citas) return [];
    const grupos = {};
    citas.forEach((c) => {
      const k = c.fechaHoraInicio.slice(0, 10);
      (grupos[k] ??= []).push(c);
    });
    return Object.keys(grupos).sort().map((k) => ({ titulo: k, data: grupos[k] }));
  }, [citas]);

  const activas = citas?.filter((c) => c.estado !== 'Cancelada') ?? [];
  const ingresoEstimado = activas.filter((c) => c.estado !== 'NoAsistio').reduce((s, c) => s + c.precio, 0);

  const titulo = modo === 'dia'
    ? (mismoDia(fecha, hoy()) ? 'Hoy, ' : '') + fechaLarga(fecha)
    : `${fechaCorta(rango.desde)} – ${fechaCorta(rango.hasta)}`;

  return (
    <View style={{ flex: 1, backgroundColor: colores.fondo }}>
      <View style={{ padding: espacio.l, paddingBottom: 0 }}>
        <Segmentos opciones={[{ valor: 'dia', texto: 'Día' }, { valor: 'semana', texto: 'Semana' }]} valor={modo} onChange={setModo} />
        <View style={estilos.navegador}>
          <Pressable onPress={() => mover(-1)} style={estilos.flecha}><Ionicons name="chevron-back" size={22} color={colores.primario} /></Pressable>
          <Pressable onPress={() => setFecha(hoy())} style={{ flex: 1 }}>
            <Text style={[tipografia.subtitulo, { textAlign: 'center' }]} numberOfLines={1}>{titulo}</Text>
            {!mismoDia(fecha, hoy()) ? <Text style={[tipografia.suave, { textAlign: 'center' }]}>Toca para volver a hoy</Text> : null}
          </Pressable>
          <Pressable onPress={() => mover(1)} style={estilos.flecha}><Ionicons name="chevron-forward" size={22} color={colores.primario} /></Pressable>
        </View>
        <View style={estilos.resumen}>
          <Text style={estilos.resumenTexto}><Text style={estilos.resumenNumero}>{activas.length}</Text> citas</Text>
          <Text style={estilos.resumenTexto}><Text style={estilos.resumenNumero}>{citas?.filter((c) => c.estado === 'Pendiente').length ?? 0}</Text> por confirmar</Text>
          <Text style={estilos.resumenTexto}><Text style={estilos.resumenNumero}>{dinero(ingresoEstimado)}</Text> estimado</Text>
        </View>
        {aviso ? (
          <Pressable onPress={() => setAviso('')}><Aviso tipo="exito" icono="notifications-outline" texto={aviso} /></Pressable>
        ) : null}
        {error ? <Aviso tipo="error" texto={error} /> : null}
      </View>

      {citas === null ? <Cargando /> : (
        <SectionList
          sections={secciones}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={{ padding: espacio.l, paddingTop: espacio.s }}
          stickySectionHeadersEnabled={false}
          refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await cargar(); setRefrescando(false); }} />}
          renderSectionHeader={({ section }) => modo === 'semana' ? (
            <Text style={[tipografia.etiqueta, { marginTop: espacio.m, marginBottom: espacio.s }]}>{fechaLarga(section.titulo)}</Text>
          ) : null}
          ListEmptyComponent={<Vacio titulo="Sin citas" texto={modo === 'dia' ? 'No hay citas este día.' : 'No hay citas esta semana.'} />}
          renderItem={({ item }) => (
            <Tarjeta onPress={() => navigation.navigate('CitaDetalle', { cita: item })}
              estilo={[estilos.cita, item.estado === 'Cancelada' && { opacity: 0.55 }]}>
              <View style={estilos.horaCol}>
                <Text style={estilos.hora}>{hora(item.fechaHoraInicio)}</Text>
                <Text style={tipografia.suave}>{hora(item.fechaHoraFin)}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[tipografia.cuerpo, { fontWeight: '600' }]} numberOfLines={1}>{item.nombreCliente}</Text>
                <Text style={tipografia.suave} numberOfLines={1}>{item.nombreServicio} · {dinero(item.precio)}</Text>
                <View style={{ marginTop: 6 }}><EstadoBadge estado={item.estado} /></View>
              </View>
              {parseFecha(item.fechaHoraInicio) <= new Date() && (item.estado === 'Pendiente' || item.estado === 'Confirmada') ? (
                <Ionicons name="alert-circle" size={20} color={colores.aviso} />
              ) : (
                <Ionicons name="chevron-forward" size={20} color={colores.gris} />
              )}
            </Tarjeta>
          )}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  navegador: { flexDirection: 'row', alignItems: 'center', marginBottom: espacio.m },
  flecha: { padding: espacio.s, borderRadius: radio.m, backgroundColor: colores.superficie, borderWidth: 1, borderColor: colores.borde },
  resumen: {
    flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colores.primarioClaro,
    borderRadius: radio.m, padding: espacio.m, marginBottom: espacio.m,
  },
  resumenTexto: { color: colores.textoSuave, fontSize: 13 },
  resumenNumero: { color: colores.primario, fontWeight: '800', fontSize: 15 },
  cita: { flexDirection: 'row', alignItems: 'center', gap: espacio.m, padding: espacio.m },
  horaCol: { width: 54, alignItems: 'center', borderRightWidth: 1, borderRightColor: colores.borde, paddingRight: espacio.s },
  hora: { fontSize: 16, fontWeight: '700', color: colores.primario },
});
