import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colores, espacio, radio, tipografia, estados } from '../theme';

export function Boton({ titulo, onPress, variante = 'primario', cargando = false, deshabilitado = false, icono, estilo, pequeno = false }) {
  const v = variantes[variante] ?? variantes.primario;
  const inactivo = deshabilitado || cargando;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactivo}
      accessibilityRole="button"
      style={({ pressed }) => [
        estilos.boton,
        pequeno && estilos.botonPequeno,
        { backgroundColor: v.fondo, borderColor: v.borde },
        pressed && { opacity: 0.85 },
        inactivo && { opacity: 0.5 },
        estilo,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={v.texto} />
      ) : (
        <View style={estilos.filaCentro}>
          {icono ? <Ionicons name={icono} size={pequeno ? 16 : 18} color={v.texto} style={{ marginRight: 6 }} /> : null}
          <Text style={[estilos.botonTexto, pequeno && { fontSize: 14 }, { color: v.texto }]}>{titulo}</Text>
        </View>
      )}
    </Pressable>
  );
}

const variantes = {
  primario: { fondo: colores.primario, texto: '#fff', borde: colores.primario },
  acento: { fondo: colores.acento, texto: '#fff', borde: colores.acento },
  secundario: { fondo: colores.superficie, texto: colores.primario, borde: colores.borde },
  peligro: { fondo: colores.superficie, texto: colores.peligro, borde: colores.peligro },
  exito: { fondo: colores.exito, texto: '#fff', borde: colores.exito },
};

export function Campo({ etiqueta, error, estilo, style, ...props }) {
  return (
    <View style={[{ marginBottom: espacio.m }, estilo]}>
      {etiqueta ? <Text style={estilos.campoEtiqueta}>{etiqueta}</Text> : null}
      <TextInput
        placeholderTextColor={colores.gris}
        {...props}
        style={[estilos.input, error && { borderColor: colores.peligro }, style]}
      />
      {error ? <Text style={estilos.error}>{error}</Text> : null}
    </View>
  );
}

export function Tarjeta({ children, estilo, onPress }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [estilos.tarjeta, pressed && { opacity: 0.9 }, estilo]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[estilos.tarjeta, estilo]}>{children}</View>;
}

export function EstadoBadge({ estado, pendienteEnvio }) {
  if (pendienteEnvio) {
    return (
      <View style={[estilos.badge, { backgroundColor: colores.avisoClaro }]}>
        <Text style={[estilos.badgeTexto, { color: colores.aviso }]}>Cancelación por enviar</Text>
      </View>
    );
  }
  const e = estados[estado] ?? estados.Pendiente;
  return (
    <View style={[estilos.badge, { backgroundColor: e.fondo }]}>
      <Text style={[estilos.badgeTexto, { color: e.color }]}>{e.texto}</Text>
    </View>
  );
}

export function Cargando({ texto = 'Cargando…' }) {
  return (
    <View style={estilos.centro}>
      <ActivityIndicator size="large" color={colores.primario} />
      <Text style={[tipografia.suave, { marginTop: espacio.s }]}>{texto}</Text>
    </View>
  );
}

export function Vacio({ icono = 'calendar-outline', titulo, texto, accion }) {
  return (
    <View style={[estilos.centro, { paddingVertical: espacio.xxl }]}>
      <Ionicons name={icono} size={44} color={colores.gris} />
      <Text style={[tipografia.subtitulo, { marginTop: espacio.m, textAlign: 'center' }]}>{titulo}</Text>
      {texto ? <Text style={[tipografia.suave, { textAlign: 'center', marginTop: espacio.xs }]}>{texto}</Text> : null}
      {accion ? <View style={{ marginTop: espacio.l }}>{accion}</View> : null}
    </View>
  );
}

export function Aviso({ tipo = 'info', texto, icono }) {
  const mapa = {
    info: [colores.infoClaro, colores.info, 'information-circle-outline'],
    aviso: [colores.avisoClaro, colores.aviso, 'cloud-offline-outline'],
    error: [colores.peligroClaro, colores.peligro, 'alert-circle-outline'],
    exito: [colores.exitoClaro, colores.exito, 'checkmark-circle-outline'],
  };
  const [fondo, color, iconoDefecto] = mapa[tipo] ?? mapa.info;
  return (
    <View style={[estilos.aviso, { backgroundColor: fondo }]}>
      <Ionicons name={icono ?? iconoDefecto} size={18} color={color} />
      <Text style={[estilos.avisoTexto, { color }]}>{texto}</Text>
    </View>
  );
}

export function Segmentos({ opciones, valor, onChange }) {
  return (
    <View style={estilos.segmentos}>
      {opciones.map((o) => {
        const activo = o.valor === valor;
        return (
          <Pressable key={o.valor} onPress={() => onChange(o.valor)} style={[estilos.segmento, activo && estilos.segmentoActivo]}>
            <Text style={[estilos.segmentoTexto, activo && { color: '#fff' }]}>{o.texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function FilaDato({ icono, etiqueta, valor }) {
  return (
    <View style={estilos.filaDato}>
      <Ionicons name={icono} size={18} color={colores.textoSuave} style={{ width: 26 }} />
      <Text style={[tipografia.suave, { flex: 1 }]}>{etiqueta}</Text>
      <Text style={[tipografia.cuerpo, { fontWeight: '600', flexShrink: 1, textAlign: 'right' }]}>{valor}</Text>
    </View>
  );
}

export const estilos = StyleSheet.create({
  boton: {
    minHeight: 48,
    borderRadius: radio.m,
    paddingHorizontal: espacio.l,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  botonPequeno: { minHeight: 38, paddingHorizontal: espacio.m },
  botonTexto: { fontSize: 16, fontWeight: '600' },
  filaCentro: { flexDirection: 'row', alignItems: 'center' },
  campoEtiqueta: { ...tipografia.suave, fontWeight: '600', marginBottom: espacio.xs },
  input: {
    backgroundColor: colores.superficie,
    borderWidth: 1,
    borderColor: colores.borde,
    borderRadius: radio.m,
    paddingHorizontal: espacio.m,
    paddingVertical: 12,
    fontSize: 16,
    color: colores.texto,
  },
  error: { color: colores.peligro, fontSize: 13, marginTop: espacio.xs },
  tarjeta: {
    backgroundColor: colores.superficie,
    borderRadius: radio.l,
    padding: espacio.l,
    marginBottom: espacio.m,
    borderWidth: 1,
    borderColor: colores.borde,
  },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radio.pill, alignSelf: 'flex-start' },
  badgeTexto: { fontSize: 12, fontWeight: '700' },
  centro: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espacio.xl },
  aviso: { flexDirection: 'row', alignItems: 'center', padding: espacio.m, borderRadius: radio.m, marginBottom: espacio.m, gap: 8 },
  avisoTexto: { flex: 1, fontSize: 14 },
  segmentos: { flexDirection: 'row', backgroundColor: colores.grisClaro, borderRadius: radio.m, padding: 3, marginBottom: espacio.m },
  segmento: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: radio.s },
  segmentoActivo: { backgroundColor: colores.primario },
  segmentoTexto: { fontWeight: '600', color: colores.textoSuave },
  filaDato: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
});
