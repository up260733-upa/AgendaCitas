import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { Aviso, Boton, Campo } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';

export default function RegistroScreen() {
  const { registrarse } = useAuth();
  const [datos, setDatos] = useState({ nombre: '', correo: '', telefono: '', password: '', confirmar: '' });
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const cambiar = (campo) => (valor) => setDatos((d) => ({ ...d, [campo]: valor }));

  const validar = () => {
    const e = {};
    if (datos.nombre.trim().length < 2) e.nombre = 'Escribe tu nombre.';
    if (!/^\S+@\S+\.\S+$/.test(datos.correo.trim())) e.correo = 'Correo no válido.';
    if (datos.password.length < 6) e.password = 'Mínimo 6 caracteres.';
    if (datos.password !== datos.confirmar) e.confirmar = 'Las contraseñas no coinciden.';
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const enviar = async () => {
    setError('');
    if (!validar()) return;
    setEnviando(true);
    try {
      await registrarse({
        nombre: datos.nombre.trim(),
        correo: datos.correo.trim(),
        telefono: datos.telefono.trim() || null,
        password: datos.password,
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colores.fondo }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: espacio.xl }} keyboardShouldPersistTaps="handled">
        <Text style={[tipografia.suave, { marginBottom: espacio.l }]}>
          Crea tu cuenta para reservar y consultar tus citas.
        </Text>
        {error ? <Aviso tipo="error" texto={error} /> : null}
        <Campo etiqueta="Nombre completo" value={datos.nombre} onChangeText={cambiar('nombre')} error={errores.nombre} />
        <Campo etiqueta="Correo" value={datos.correo} onChangeText={cambiar('correo')} keyboardType="email-address"
          autoCapitalize="none" error={errores.correo} />
        <Campo etiqueta="Teléfono (opcional)" value={datos.telefono} onChangeText={cambiar('telefono')} keyboardType="phone-pad" />
        <Campo etiqueta="Contraseña" value={datos.password} onChangeText={cambiar('password')} secureTextEntry error={errores.password} />
        <Campo etiqueta="Confirmar contraseña" value={datos.confirmar} onChangeText={cambiar('confirmar')} secureTextEntry error={errores.confirmar} />
        <Boton titulo="Crear cuenta" onPress={enviar} cargando={enviando} estilo={{ marginTop: espacio.s }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
