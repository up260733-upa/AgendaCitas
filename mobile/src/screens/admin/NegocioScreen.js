import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Tarjeta } from '../../components/ui';
import { colores, espacio, tipografia } from '../../theme';

const opciones = [
  { pantalla: 'ServiciosAdmin', icono: 'cut-outline', titulo: 'Servicios', texto: 'Crear, editar y desactivar servicios (nombre, duración y precio).' },
  { pantalla: 'Horarios', icono: 'time-outline', titulo: 'Horario de atención', texto: 'Horario por día de la semana y días no laborables.' },
];

export default function NegocioScreen({ navigation }) {
  return (
    <ScrollView style={{ backgroundColor: colores.fondo }} contentContainerStyle={{ padding: espacio.l }}>
      <Text style={[tipografia.suave, { marginBottom: espacio.l }]}>Configura lo que tus clientes ven al reservar.</Text>
      {opciones.map((o) => (
        <Tarjeta key={o.pantalla} onPress={() => navigation.navigate(o.pantalla)} estilo={estilos.fila}>
          <View style={estilos.icono}><Ionicons name={o.icono} size={24} color={colores.primario} /></View>
          <View style={{ flex: 1 }}>
            <Text style={tipografia.subtitulo}>{o.titulo}</Text>
            <Text style={tipografia.suave}>{o.texto}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colores.gris} />
        </Tarjeta>
      ))}
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: espacio.m },
  icono: { width: 48, height: 48, borderRadius: 12, backgroundColor: colores.primarioClaro, alignItems: 'center', justifyContent: 'center' },
});
