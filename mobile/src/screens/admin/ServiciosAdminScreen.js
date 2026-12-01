import { useCallback, useLayoutEffect, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, Switch, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../api/client';
import { Aviso, Cargando, Tarjeta, Vacio } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';
import { dinero } from '../../utils/fechas';

export default function ServiciosAdminScreen({ navigation }) {
  const [servicios, setServicios] = useState(null);
  const [error, setError] = useState('');
  const [refrescando, setRefrescando] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={() => navigation.navigate('ServicioForm', {})} hitSlop={10}>
          <Ionicons name="add-circle" size={28} color={colores.primario} />
        </Pressable>
      ),
    });
  }, [navigation]);

  const cargar = useCallback(async () => {
    try {
      setError('');
      setServicios(await api.get('/servicios?incluirInactivos=true'));
    } catch (e) {
      setError(e.message);
      setServicios((s) => s ?? []);
    }
  }, []);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const alternar = async (s) => {
    const nuevo = { ...s, activo: !s.activo };
    setServicios((lista) => lista.map((x) => (x.id === s.id ? nuevo : x)));
    try {
      await api.put(`/servicios/${s.id}`, {
        nombre: s.nombre, descripcion: s.descripcion, duracionMinutos: s.duracionMinutos, precio: s.precio, activo: nuevo.activo,
      });
    } catch (e) {
      Alert.alert('Error', e.message);
      cargar();
    }
  };

  if (servicios === null) return <Cargando />;

  return (
    <FlatList
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={{ padding: espacio.l }}
      data={servicios}
      keyExtractor={(s) => String(s.id)}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await cargar(); setRefrescando(false); }} />}
      ListHeaderComponent={
        <>
          {error ? <Aviso tipo="error" texto={error} /> : null}
          <Text style={[tipografia.suave, { marginBottom: espacio.m }]}>
            Toca un servicio para editarlo. El interruptor lo activa o desactiva; los inactivos no aparecen para los clientes.
          </Text>
        </>
      }
      ListEmptyComponent={<Vacio icono="cut-outline" titulo="Sin servicios" texto="Agrega el primero con el botón +." />}
      renderItem={({ item }) => (
        <Tarjeta onPress={() => navigation.navigate('ServicioForm', { servicio: item })}
          estilo={{ flexDirection: 'row', alignItems: 'center', opacity: item.activo ? 1 : 0.6 }}>
          <View style={{ flex: 1 }}>
            <Text style={tipografia.subtitulo}>{item.nombre}</Text>
            <Text style={tipografia.suave}>{item.duracionMinutos} min · {dinero(item.precio)}{item.activo ? '' : ' · Inactivo'}</Text>
          </View>
          <Switch value={item.activo} onValueChange={() => alternar(item)}
            trackColor={{ true: colores.exito, false: colores.borde }} thumbColor="#fff" />
        </Tarjeta>
      )}
    />
  );
}
