import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Aviso, Boton, Cargando, Tarjeta, Vacio } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';
import { dinero } from '../../utils/fechas';

export default function ServiciosScreen({ navigation }) {
  const { usuario } = useAuth();
  const [servicios, setServicios] = useState(null);
  const [error, setError] = useState('');
  const [refrescando, setRefrescando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setError('');
      setServicios(await api.get('/servicios'));
    } catch (e) {
      setError(e.message);
      setServicios((s) => s ?? []);
    }
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  if (servicios === null) return <Cargando texto="Cargando servicios…" />;

  return (
    <FlatList
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={{ padding: espacio.l }}
      data={servicios}
      keyExtractor={(s) => String(s.id)}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await cargar(); setRefrescando(false); }} />}
      ListHeaderComponent={
        <View style={{ marginBottom: espacio.l }}>
          <Text style={tipografia.titulo}>Hola, {usuario?.nombre?.split(' ')[0]}</Text>
          <Text style={tipografia.suave}>Elige el servicio que quieres reservar.</Text>
          {error ? <View style={{ marginTop: espacio.m }}><Aviso tipo="error" texto={error} /></View> : null}
        </View>
      }
      ListEmptyComponent={!error ? <Vacio icono="cut-outline" titulo="No hay servicios disponibles" /> : null}
      renderItem={({ item }) => (
        <Tarjeta onPress={() => navigation.navigate('Reservar', { servicio: item })}>
          <View style={estilos.fila}>
            <View style={estilos.icono}>
              <Ionicons name="cut-outline" size={22} color={colores.primario} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={tipografia.subtitulo}>{item.nombre}</Text>
              {item.descripcion ? <Text style={[tipografia.suave, { marginTop: 2 }]}>{item.descripcion}</Text> : null}
              <View style={[estilos.fila, { marginTop: espacio.s }]}>
                <Ionicons name="time-outline" size={15} color={colores.textoSuave} />
                <Text style={[tipografia.suave, { marginLeft: 4, marginRight: espacio.l }]}>{item.duracionMinutos} min</Text>
                <Text style={estilos.precio}>{dinero(item.precio)}</Text>
              </View>
            </View>
          </View>
          <Boton titulo="Reservar" pequeno icono="calendar-outline" estilo={{ marginTop: espacio.m }}
            onPress={() => navigation.navigate('Reservar', { servicio: item })} />
        </Tarjeta>
      )}
    />
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center' },
  icono: {
    width: 44, height: 44, borderRadius: 12, backgroundColor: colores.primarioClaro,
    alignItems: 'center', justifyContent: 'center', marginRight: espacio.m, alignSelf: 'flex-start',
  },
  precio: { fontSize: 16, fontWeight: '700', color: colores.acento },
});
