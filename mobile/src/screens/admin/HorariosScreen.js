import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../api/client';
import { Aviso, Boton, Campo, Cargando, Tarjeta } from '../../components/ui';
import { colores, espacio, radio, tipografia } from '../../theme';
import { fechaLarga } from '../../utils/fechas';

// Orden de lunes a domingo (la API usa 0 = domingo).
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

export default function HorariosScreen() {
  const [horarios, setHorarios] = useState(null);
  const [dias, setDias] = useState([]);
  const [error, setError] = useState('');
  const [guardado, setGuardado] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [nuevaFecha, setNuevaFecha] = useState('');
  const [nuevoMotivo, setNuevoMotivo] = useState('');
  const [agregando, setAgregando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [h, d] = await Promise.all([api.get('/horarios'), api.get('/dias-no-laborables')]);
      setHorarios(h.map((x) => ({ ...x, horaApertura: x.horaApertura ?? '10:00', horaCierre: x.horaCierre ?? '19:00' })));
      setDias(d);
    } catch (e) {
      setError(e.message);
      setHorarios((x) => x ?? []);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const cambiar = (diaSemana, campo, valor) => {
    setGuardado(false);
    setHorarios((lista) => lista.map((h) => (h.diaSemana === diaSemana ? { ...h, [campo]: valor } : h)));
  };

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      const r = await api.put('/horarios', horarios.map((h) => ({
        diaSemana: h.diaSemana, abierto: h.abierto, horaApertura: h.horaApertura, horaCierre: h.horaCierre,
      })));
      setHorarios(r.map((x) => ({ ...x, horaApertura: x.horaApertura ?? '10:00', horaCierre: x.horaCierre ?? '19:00' })));
      setGuardado(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const agregarDia = async () => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(nuevaFecha.trim()) || !nuevoMotivo.trim()) {
      Alert.alert('Datos incompletos', 'Escribe la fecha como AAAA-MM-DD y un motivo.');
      return;
    }
    setAgregando(true);
    try {
      const d = await api.post('/dias-no-laborables', { fecha: nuevaFecha.trim(), motivo: nuevoMotivo.trim() });
      setDias((lista) => [...lista, d].sort((a, b) => a.fecha.localeCompare(b.fecha)));
      setNuevaFecha('');
      setNuevoMotivo('');
    } catch (e) {
      Alert.alert('No se pudo agregar', e.message);
    } finally {
      setAgregando(false);
    }
  };

  const quitarDia = (d) => Alert.alert('Quitar día', `¿Quitar ${fechaLarga(d.fecha)} (${d.motivo})?`, [
    { text: 'No', style: 'cancel' },
    {
      text: 'Quitar', style: 'destructive', onPress: async () => {
        try {
          await api.delete(`/dias-no-laborables/${d.id}`);
          setDias((lista) => lista.filter((x) => x.id !== d.id));
        } catch (e) {
          Alert.alert('Error', e.message);
        }
      },
    },
  ]);

  if (horarios === null) return <Cargando />;

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.fondo }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: espacio.l }} keyboardShouldPersistTaps="handled">
        <Text style={[tipografia.subtitulo, { marginBottom: espacio.s }]}>Horario semanal</Text>
        {error ? <Aviso tipo="error" texto={error} /> : null}
        {guardado ? <Aviso tipo="exito" texto="Horario guardado." /> : null}
        <Tarjeta>
          {ORDEN.map((n) => {
            const h = horarios.find((x) => x.diaSemana === n);
            if (!h) return null;
            return (
              <View key={n} style={estilos.dia}>
                <Text style={[tipografia.cuerpo, { width: 86, fontWeight: '600' }]}>{h.nombreDia}</Text>
                <Switch value={h.abierto} onValueChange={(v) => cambiar(n, 'abierto', v)}
                  trackColor={{ true: colores.exito, false: colores.borde }} thumbColor="#fff" />
                {h.abierto ? (
                  <View style={estilos.horas}>
                    <TextInput style={estilos.hora} value={h.horaApertura} onChangeText={(v) => cambiar(n, 'horaApertura', v)}
                      maxLength={5} keyboardType="numbers-and-punctuation" />
                    <Text style={tipografia.suave}>a</Text>
                    <TextInput style={estilos.hora} value={h.horaCierre} onChangeText={(v) => cambiar(n, 'horaCierre', v)}
                      maxLength={5} keyboardType="numbers-and-punctuation" />
                  </View>
                ) : (
                  <Text style={[tipografia.suave, { flex: 1, textAlign: 'right' }]}>Cerrado</Text>
                )}
              </View>
            );
          })}
        </Tarjeta>
        <Boton titulo="Guardar horario" icono="save-outline" onPress={guardar} cargando={guardando} />

        <Text style={[tipografia.subtitulo, { marginTop: espacio.xl, marginBottom: espacio.s }]}>Días no laborables</Text>
        <Tarjeta>
          {dias.length === 0 ? <Text style={tipografia.suave}>No hay días registrados.</Text> : null}
          {dias.map((d) => (
            <View key={d.id} style={estilos.noLaborable}>
              <Ionicons name="calendar-clear-outline" size={18} color={colores.peligro} />
              <View style={{ flex: 1, marginLeft: espacio.s }}>
                <Text style={tipografia.cuerpo}>{fechaLarga(d.fecha)}</Text>
                <Text style={tipografia.suave}>{d.motivo}</Text>
              </View>
              <Pressable onPress={() => quitarDia(d)} hitSlop={10}>
                <Ionicons name="trash-outline" size={20} color={colores.peligro} />
              </Pressable>
            </View>
          ))}
        </Tarjeta>
        <Tarjeta>
          <Text style={[tipografia.cuerpo, { fontWeight: '600', marginBottom: espacio.s }]}>Agregar día</Text>
          <Campo etiqueta="Fecha (AAAA-MM-DD)" value={nuevaFecha} onChangeText={setNuevaFecha} placeholder="2026-12-24"
            keyboardType="numbers-and-punctuation" maxLength={10} />
          <Campo etiqueta="Motivo" value={nuevoMotivo} onChangeText={setNuevoMotivo} placeholder="Vacaciones" />
          <Boton titulo="Agregar" variante="secundario" pequeno icono="add" onPress={agregarDia} cargando={agregando} />
        </Tarjeta>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  dia: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colores.grisClaro },
  horas: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  hora: {
    borderWidth: 1, borderColor: colores.borde, borderRadius: radio.s, paddingHorizontal: 8, paddingVertical: 6,
    width: 62, textAlign: 'center', fontSize: 15, color: colores.texto, backgroundColor: colores.fondo,
  },
  noLaborable: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
});
