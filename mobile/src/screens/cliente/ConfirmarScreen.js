import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { CommonActions } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../api/client';
import { notificarReserva } from '../../services/notificaciones';
import { Aviso, Boton, FilaDato, Tarjeta } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';
import { dinero, fechaLarga, hora } from '../../utils/fechas';

export default function ConfirmarScreen({ route, navigation }) {
  const { servicio, espacio: horario } = route.params;
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [cita, setCita] = useState(null);

  const confirmar = async () => {
    setEnviando(true);
    setError('');
    try {
      const nueva = await api.post('/citas', { servicioId: servicio.id, fechaHoraInicio: horario.inicio });
      setCita(nueva);
      notificarReserva(nueva);
    } catch (e) {
      if (e.status === 409) {
        Alert.alert('Horario ocupado', e.message, [{ text: 'Elegir otro', onPress: () => navigation.goBack() }]);
      } else {
        setError(e.message);
      }
    } finally {
      setEnviando(false);
    }
  };

  const irAMisCitas = () => {
    navigation.dispatch(CommonActions.reset({ index: 0, routes: [{ name: 'Servicios' }] }));
    navigation.getParent()?.navigate('MisCitasTab');
  };

  if (cita) {
    return (
      <ScrollView style={{ backgroundColor: colores.fondo }} contentContainerStyle={{ padding: espacio.xl, alignItems: 'stretch' }}>
        <View style={{ alignItems: 'center', marginVertical: espacio.xl }}>
          <Ionicons name="checkmark-circle" size={72} color={colores.exito} />
          <Text style={[tipografia.titulo, { marginTop: espacio.m }]}>¡Cita reservada!</Text>
          <Text style={[tipografia.suave, { textAlign: 'center', marginTop: espacio.xs }]}>
            Tu cita quedó como pendiente de confirmar por el negocio. Te enviaremos un recordatorio una hora antes.
          </Text>
        </View>
        <Tarjeta>
          <FilaDato icono="cut-outline" etiqueta="Servicio" valor={cita.nombreServicio} />
          <FilaDato icono="calendar-outline" etiqueta="Fecha" valor={fechaLarga(cita.fechaHoraInicio)} />
          <FilaDato icono="time-outline" etiqueta="Hora" valor={`${hora(cita.fechaHoraInicio)} – ${hora(cita.fechaHoraFin)}`} />
          <FilaDato icono="cash-outline" etiqueta="Precio" valor={dinero(cita.precio)} />
        </Tarjeta>
        <Boton titulo="Ver mis citas" onPress={irAMisCitas} />
      </ScrollView>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: colores.fondo }} contentContainerStyle={{ padding: espacio.xl }}>
      <Text style={[tipografia.subtitulo, { marginBottom: espacio.m }]}>Revisa los datos de tu cita</Text>
      <Tarjeta>
        <FilaDato icono="cut-outline" etiqueta="Servicio" valor={servicio.nombre} />
        <FilaDato icono="calendar-outline" etiqueta="Fecha" valor={fechaLarga(horario.inicio)} />
        <FilaDato icono="time-outline" etiqueta="Hora" valor={`${hora(horario.inicio)} – ${hora(horario.fin)}`} />
        <FilaDato icono="hourglass-outline" etiqueta="Duración" valor={`${servicio.duracionMinutos} min`} />
        <FilaDato icono="cash-outline" etiqueta="Precio" valor={dinero(servicio.precio)} />
      </Tarjeta>
      <Aviso tipo="info" texto="Puedes cancelar sin problema hasta 2 horas antes de la cita." />
      {error ? <Aviso tipo="error" texto={error} /> : null}
      <Boton titulo="Confirmar reserva" icono="checkmark" onPress={confirmar} cargando={enviando} />
      <Boton titulo="Elegir otro horario" variante="secundario" onPress={() => navigation.goBack()} estilo={{ marginTop: espacio.m }} />
    </ScrollView>
  );
}
