import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { Aviso, Boton, Campo } from '../../components/ui';
import { probarServidor } from '../../api/client';
import { colores, espacio, tipografia } from '../../theme';

export default function LoginScreen({ navigation }) {
  const { iniciarSesion, servidor, cambiarServidor } = useAuth();
  const [correo, setCorreo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const [editandoServidor, setEditandoServidor] = useState(false);
  const [nuevoServidor, setNuevoServidor] = useState(servidor);
  const [probando, setProbando] = useState(false);
  const [estadoServidor, setEstadoServidor] = useState(null);

  const entrar = async () => {
    setError('');
    if (!correo.trim() || !password) {
      setError('Escribe tu correo y contraseña.');
      return;
    }
    setEnviando(true);
    try {
      await iniciarSesion(correo.trim(), password);
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  };

  const guardarServidor = async () => {
    setProbando(true);
    setEstadoServidor(null);
    const ok = await probarServidor(nuevoServidor);
    setEstadoServidor(ok ? 'ok' : 'error');
    if (ok) {
      await cambiarServidor(nuevoServidor);
      setEditandoServidor(false);
    }
    setProbando(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colores.fondo }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={estilos.contenido} keyboardShouldPersistTaps="handled">
          <View style={estilos.logo}>
            <Ionicons name="calendar" size={40} color="#fff" />
          </View>
          <Text style={[tipografia.titulo, { textAlign: 'center' }]}>Agenda de Citas</Text>
          <Text style={[tipografia.suave, { textAlign: 'center', marginBottom: espacio.xl }]}>
            Reserva tu cita en segundos
          </Text>

          {error ? <Aviso tipo="error" texto={error} /> : null}

          <Campo etiqueta="Correo" value={correo} onChangeText={setCorreo} keyboardType="email-address"
            autoCapitalize="none" autoComplete="email" placeholder="tucorreo@ejemplo.com" />
          <Campo etiqueta="Contraseña" value={password} onChangeText={setPassword} secureTextEntry
            placeholder="••••••" onSubmitEditing={entrar} />

          <Boton titulo="Iniciar sesión" onPress={entrar} cargando={enviando} />
          <Boton titulo="Crear una cuenta" variante="secundario" onPress={() => navigation.navigate('Registro')}
            estilo={{ marginTop: espacio.m }} />

          <View style={estilos.servidor}>
            {editandoServidor ? (
              <>
                <Campo etiqueta="Dirección de la API" value={nuevoServidor} onChangeText={setNuevoServidor}
                  autoCapitalize="none" keyboardType="url" placeholder="http://192.168.1.100:5080" />
                {estadoServidor === 'error' ? (
                  <Aviso tipo="error" texto="No hubo respuesta. Revisa la IP, que la API esté encendida y que el celular esté en la misma red." />
                ) : null}
                <View style={{ flexDirection: 'row', gap: espacio.s }}>
                  <Boton titulo="Cancelar" variante="secundario" pequeno estilo={{ flex: 1 }}
                    onPress={() => { setEditandoServidor(false); setNuevoServidor(servidor); setEstadoServidor(null); }} />
                  <Boton titulo="Probar y guardar" pequeno estilo={{ flex: 1 }} cargando={probando} onPress={guardarServidor} />
                </View>
              </>
            ) : (
              <Pressable onPress={() => setEditandoServidor(true)} style={estilos.servidorFila}>
                <Ionicons name="server-outline" size={16} color={colores.textoSuave} />
                <Text style={[tipografia.suave, { marginLeft: 6, flex: 1 }]} numberOfLines={1}>Servidor: {servidor}</Text>
                <Text style={{ color: colores.primario, fontWeight: '600' }}>Cambiar</Text>
              </Pressable>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const estilos = StyleSheet.create({
  contenido: { padding: espacio.xl, paddingTop: espacio.xxl, flexGrow: 1, justifyContent: 'center' },
  logo: {
    width: 76, height: 76, borderRadius: 22, backgroundColor: colores.primario,
    alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: espacio.l,
  },
  servidor: { marginTop: espacio.xxl, paddingTop: espacio.l, borderTopWidth: 1, borderTopColor: colores.borde },
  servidorFila: { flexDirection: 'row', alignItems: 'center' },
});
