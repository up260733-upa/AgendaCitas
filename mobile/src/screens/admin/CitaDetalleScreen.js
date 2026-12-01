import { useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { api } from '../../api/client';
import { Aviso, Boton, EstadoBadge, FilaDato, Tarjeta } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';
import { dinero, fechaConAnio, fechaLarga, hora, parseFecha } from '../../utils/fechas';

export default function CitaDetalleScreen({ route, navigation }) {
  const [cita, setCita] = useState(route.params.cita);
  const [enviando, setEnviando] = useState(null);
  const [error, setError] = useState('');

  const yaEmpezo = parseFecha(cita.fechaHoraInicio) <= new Date();
  const activa = cita.estado === 'Pendiente' || cita.estado === 'Confirmada';
  const cerrada = cita.estado === 'Completada' || cita.estado === 'NoAsistio';

  const cambiar = async (estado) => {
    setEnviando(estado);
    setError('');
    try {
      const nueva = estado === 'Cancelada'
        ? await api.put(`/citas/${cita.id}/cancelar`)
        : await api.put(`/citas/${cita.id}/estado`, { estado });
      setCita(nueva);
    } catch (e) {
      setError(e.message);
    } finally {
      setEnviando(null);
    }
  };

  const confirmarCancelacion = () => Alert.alert('Cancelar cita', `¿Cancelar la cita de ${cita.nombreCliente}? El horario quedará libre.`, [
    { text: 'No', style: 'cancel' },
    { text: 'Sí, cancelar', style: 'destructive', onPress: () => cambiar('Cancelada') },
  ]);

  return (
    <ScrollView style={{ backgroundColor: colores.fondo }} contentContainerStyle={{ padding: espacio.l }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: espacio.m }}>
        <Text style={tipografia.titulo}>Cita #{cita.id}</Text>
        <EstadoBadge estado={cita.estado} />
      </View>

      {error ? <Aviso tipo="error" texto={error} /> : null}

      <Tarjeta>
        <FilaDato icono="person-outline" etiqueta="Cliente" valor={cita.nombreCliente} />
        <FilaDato icono="call-outline" etiqueta="Teléfono" valor={cita.telefonoCliente || '—'} />
        <FilaDato icono="cut-outline" etiqueta="Servicio" valor={cita.nombreServicio} />
        <FilaDato icono="calendar-outline" etiqueta="Fecha" valor={fechaLarga(cita.fechaHoraInicio)} />
        <FilaDato icono="time-outline" etiqueta="Horario" valor={`${hora(cita.fechaHoraInicio)} – ${hora(cita.fechaHoraFin)}`} />
        <FilaDato icono="cash-outline" etiqueta="Precio" valor={dinero(cita.precio)} />
        <FilaDato icono="create-outline" etiqueta="Reservada el" valor={`${fechaConAnio(cita.fechaCreacion)} ${hora(cita.fechaCreacion)}`} />
        {cita.fechaCancelacion ? (
          <FilaDato icono="close-circle-outline" etiqueta="Cancelada el" valor={`${fechaConAnio(cita.fechaCancelacion)} ${hora(cita.fechaCancelacion)}`} />
        ) : null}
      </Tarjeta>

      {cita.telefonoCliente ? (
        <Boton titulo="Llamar al cliente" variante="secundario" icono="call-outline" estilo={{ marginBottom: espacio.m }}
          onPress={() => Linking.openURL(`tel:${cita.telefonoCliente}`)} />
      ) : null}

      <Text style={[tipografia.etiqueta, { marginVertical: espacio.s }]}>Cambiar estado</Text>

      {cita.estado === 'Pendiente' ? (
        <Boton titulo="Confirmar cita" icono="checkmark-done-outline" cargando={enviando === 'Confirmada'}
          onPress={() => cambiar('Confirmada')} estilo={{ marginBottom: espacio.s }} />
      ) : null}

      {(activa || cerrada) ? (
        <>
          <Boton titulo="Marcar como completada" variante="exito" icono="checkmark-circle-outline"
            deshabilitado={!yaEmpezo || cita.estado === 'Completada'} cargando={enviando === 'Completada'}
            onPress={() => cambiar('Completada')} estilo={{ marginBottom: espacio.s }} />
          <Boton titulo="Marcar como no asistió" variante="secundario" icono="person-remove-outline"
            deshabilitado={!yaEmpezo || cita.estado === 'NoAsistio'} cargando={enviando === 'NoAsistio'}
            onPress={() => cambiar('NoAsistio')} estilo={{ marginBottom: espacio.s }} />
          {!yaEmpezo ? (
            <Text style={[tipografia.suave, { marginBottom: espacio.s }]}>
              Podrás marcarla como completada o no asistió cuando llegue la hora de la cita.
            </Text>
          ) : null}
        </>
      ) : null}

      {activa ? (
        <Boton titulo="Cancelar cita" variante="peligro" icono="close-outline" cargando={enviando === 'Cancelada'}
          onPress={confirmarCancelacion} />
      ) : null}

      {cita.estado === 'Cancelada' ? <Aviso tipo="info" texto="Esta cita está cancelada y ya no puede cambiar de estado." /> : null}

      <Boton titulo="Volver a la agenda" variante="secundario" onPress={() => navigation.goBack()} estilo={{ marginTop: espacio.l }} />
    </ScrollView>
  );
}
