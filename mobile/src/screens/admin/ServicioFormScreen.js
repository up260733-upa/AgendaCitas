import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from 'react-native';
import { api } from '../../api/client';
import { Aviso, Boton, Campo } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';

export default function ServicioFormScreen({ route, navigation }) {
  const original = route.params?.servicio;
  const [nombre, setNombre] = useState(original?.nombre ?? '');
  const [descripcion, setDescripcion] = useState(original?.descripcion ?? '');
  const [duracion, setDuracion] = useState(String(original?.duracionMinutos ?? 30));
  const [precio, setPrecio] = useState(String(original?.precio ?? ''));
  const [activo, setActivo] = useState(original?.activo ?? true);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: original ? 'Editar servicio' : 'Nuevo servicio' });
  }, [navigation, original]);

  const guardar = async () => {
    const e = {};
    const dur = parseInt(duracion, 10);
    const pre = parseFloat(precio.replace(',', '.'));
    if (nombre.trim().length < 2) e.nombre = 'Escribe el nombre.';
    if (!(dur >= 5 && dur <= 480)) e.duracion = 'Entre 5 y 480 minutos.';
    if (!(pre >= 0)) e.precio = 'Precio no válido.';
    setErrores(e);
    if (Object.keys(e).length) return;

    setGuardando(true);
    setError('');
    const cuerpo = { nombre: nombre.trim(), descripcion: descripcion.trim() || null, duracionMinutos: dur, precio: pre, activo };
    try {
      if (original) await api.put(`/servicios/${original.id}`, cuerpo);
      else await api.post('/servicios', cuerpo);
      navigation.goBack();
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.fondo }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: espacio.l }} keyboardShouldPersistTaps="handled">
        {error ? <Aviso tipo="error" texto={error} /> : null}
        <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} error={errores.nombre} />
        <Campo etiqueta="Descripción" value={descripcion} onChangeText={setDescripcion} multiline
          style={{ minHeight: 70, textAlignVertical: 'top' }} />
        <View style={{ flexDirection: 'row', gap: espacio.m }}>
          <Campo etiqueta="Duración (min)" value={duracion} onChangeText={setDuracion} keyboardType="number-pad"
            error={errores.duracion} estilo={{ flex: 1 }} />
          <Campo etiqueta="Precio ($)" value={precio} onChangeText={setPrecio} keyboardType="decimal-pad"
            error={errores.precio} estilo={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: espacio.m }}>
          <View style={{ flex: 1 }}>
            <Text style={tipografia.cuerpo}>Activo</Text>
            <Text style={tipografia.suave}>Los clientes solo ven los servicios activos.</Text>
          </View>
          <Switch value={activo} onValueChange={setActivo} trackColor={{ true: colores.exito, false: colores.borde }} thumbColor="#fff" />
        </View>
        <Boton titulo="Guardar" icono="save-outline" onPress={guardar} cargando={guardando} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
