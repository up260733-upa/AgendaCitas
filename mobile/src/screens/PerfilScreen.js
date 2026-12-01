import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { escucharConexion } from '../services/tiempoReal';
import { Aviso, Boton, Campo, FilaDato, Tarjeta } from '../components/ui';
import { colores, espacio, tipografia } from '../theme';
import { fechaConAnio } from '../utils/fechas';

export default function PerfilScreen() {
  const { usuario, esAdmin, cerrarSesion, actualizarUsuario, servidor } = useAuth();
  const [editando, setEditando] = useState(false);
  const [nombre, setNombre] = useState(usuario.nombre);
  const [telefono, setTelefono] = useState(usuario.telefono ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [enVivo, setEnVivo] = useState(false);

  useEffect(() => escucharConexion(setEnVivo), []);

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      const nuevo = await api.put('/auth/perfil', { nombre: nombre.trim(), telefono: telefono.trim() || null });
      await actualizarUsuario(nuevo);
      setEditando(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setGuardando(false);
    }
  };

  const salir = () => Alert.alert('Cerrar sesión', '¿Seguro que quieres salir?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Salir', style: 'destructive', onPress: cerrarSesion },
  ]);

  return (
    <ScrollView style={{ backgroundColor: colores.fondo }} contentContainerStyle={{ padding: espacio.l }}>
      <View style={estilos.cabecera}>
        <View style={estilos.avatar}>
          <Text style={estilos.inicial}>{usuario.nombre.charAt(0).toUpperCase()}</Text>
        </View>
        <Text style={tipografia.titulo}>{usuario.nombre}</Text>
        <Text style={tipografia.suave}>{esAdmin ? 'Administrador' : 'Cliente'}</Text>
      </View>

      {error ? <Aviso tipo="error" texto={error} /> : null}

      <Tarjeta>
        {editando ? (
          <>
            <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} />
            <Campo etiqueta="Teléfono" value={telefono} onChangeText={setTelefono} keyboardType="phone-pad" />
            <View style={{ flexDirection: 'row', gap: espacio.s }}>
              <Boton titulo="Cancelar" variante="secundario" pequeno estilo={{ flex: 1 }}
                onPress={() => { setEditando(false); setNombre(usuario.nombre); setTelefono(usuario.telefono ?? ''); }} />
              <Boton titulo="Guardar" pequeno estilo={{ flex: 1 }} cargando={guardando} onPress={guardar} />
            </View>
          </>
        ) : (
          <>
            <FilaDato icono="mail-outline" etiqueta="Correo" valor={usuario.correo} />
            <FilaDato icono="call-outline" etiqueta="Teléfono" valor={usuario.telefono || '—'} />
            <FilaDato icono="calendar-outline" etiqueta="Cliente desde" valor={fechaConAnio(usuario.fechaRegistro)} />
            <Boton titulo="Editar datos" variante="secundario" pequeno icono="create-outline" estilo={{ marginTop: espacio.m }}
              onPress={() => setEditando(true)} />
          </>
        )}
      </Tarjeta>

      <Tarjeta>
        <FilaDato icono="server-outline" etiqueta="Servidor" valor={servidor} />
        <View style={estilos.fila}>
          <Ionicons name={enVivo ? 'flash' : 'flash-off-outline'} size={18} color={enVivo ? colores.exito : colores.gris} style={{ width: 26 }} />
          <Text style={[tipografia.suave, { flex: 1 }]}>Tiempo real</Text>
          <Text style={{ fontWeight: '600', color: enVivo ? colores.exito : colores.gris }}>{enVivo ? 'Conectado' : 'Desconectado'}</Text>
        </View>
        <FilaDato icono="information-circle-outline" etiqueta="Versión" valor={Constants.expoConfig?.version ?? '1.0.0'} />
      </Tarjeta>

      <Boton titulo="Cerrar sesión" variante="peligro" icono="log-out-outline" onPress={salir} />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  cabecera: { alignItems: 'center', marginVertical: espacio.l },
  avatar: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: colores.primario,
    alignItems: 'center', justifyContent: 'center', marginBottom: espacio.m,
  },
  inicial: { color: '#fff', fontSize: 30, fontWeight: '700' },
  fila: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
});
