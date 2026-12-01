import { StyleSheet, Text, View } from 'react-native';
import { colores, espacio, radio } from '../theme';

// Gráficas de barras hechas con View (no requieren librerías nativas).

/** Barras verticales. datos: [{ etiqueta, valor, resaltar }] */
export function BarrasVerticales({ datos, alto = 150, formato = (v) => `${v}`, color = colores.primario, colorResaltado = colores.acento }) {
  const max = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <View>
      <View style={[estilos.areaVertical, { height: alto + 18 }]}>
        {datos.map((d) => {
          const h = Math.max(2, (d.valor / max) * alto);
          return (
            <View key={d.etiqueta} style={estilos.columna}>
              <Text style={estilos.valorVertical} numberOfLines={1}>{d.valor > 0 ? formato(d.valor) : ''}</Text>
              <View style={[estilos.barraVertical, { height: h, backgroundColor: d.resaltar ? colorResaltado : color }]} />
            </View>
          );
        })}
      </View>
      <View style={estilos.ejeX}>
        {datos.map((d) => (
          <Text key={d.etiqueta} style={estilos.etiquetaX} numberOfLines={1}>{d.etiqueta}</Text>
        ))}
      </View>
    </View>
  );
}

/** Barras horizontales. datos: [{ etiqueta, valor, detalle, resaltar }] */
export function BarrasHorizontales({ datos, formato = (v) => `${v}`, max: maxFijo, color = colores.primario, colorResaltado = colores.acento }) {
  const max = maxFijo ?? Math.max(1, ...datos.map((d) => d.valor));
  return (
    <View>
      {datos.map((d) => (
        <View key={d.etiqueta} style={{ marginBottom: espacio.m }}>
          <View style={estilos.filaEtiqueta}>
            <Text style={estilos.etiquetaH} numberOfLines={1}>{d.etiqueta}</Text>
            <Text style={estilos.valorH}>{formato(d.valor)}</Text>
          </View>
          <View style={estilos.pista}>
            <View style={[estilos.relleno, { width: `${Math.min(100, (d.valor / max) * 100)}%`, backgroundColor: d.resaltar ? colorResaltado : color }]} />
          </View>
          {d.detalle ? <Text style={estilos.detalle}>{d.detalle}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Dos barras por fila (por ejemplo cancelación e inasistencia). */
export function BarrasDobles({ datos, leyendaA, leyendaB, colorA = colores.peligro, colorB = colores.gris, formato = (v) => `${v}%` }) {
  const max = Math.max(1, ...datos.flatMap((d) => [d.a, d.b]));
  return (
    <View>
      <View style={[estilos.filaEtiqueta, { justifyContent: 'flex-start', gap: espacio.l, marginBottom: espacio.m }]}>
        <Leyenda color={colorA} texto={leyendaA} />
        <Leyenda color={colorB} texto={leyendaB} />
      </View>
      {datos.map((d) => (
        <View key={d.etiqueta} style={{ marginBottom: espacio.m }}>
          <Text style={[estilos.etiquetaH, { marginBottom: 4 }]} numberOfLines={1}>{d.etiqueta}</Text>
          {[[d.a, colorA], [d.b, colorB]].map(([v, c], i) => (
            <View key={i} style={[estilos.filaEtiqueta, { marginBottom: 3 }]}>
              <View style={[estilos.pista, { flex: 1, height: 8 }]}>
                <View style={[estilos.relleno, { width: `${(v / max) * 100}%`, backgroundColor: c }]} />
              </View>
              <Text style={[estilos.valorH, { width: 52, textAlign: 'right' }]}>{formato(v)}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

export function Leyenda({ color, texto }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: color, marginRight: 6 }} />
      <Text style={{ fontSize: 12, color: colores.textoSuave }}>{texto}</Text>
    </View>
  );
}

export function Indicador({ titulo, valor, detalle, color = colores.primario }) {
  return (
    <View style={estilos.indicador}>
      <Text style={estilos.indicadorTitulo}>{titulo}</Text>
      <Text style={[estilos.indicadorValor, { color }]} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text>
      {detalle ? <Text style={estilos.indicadorDetalle}>{detalle}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  areaVertical: { flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderBottomColor: colores.borde },
  columna: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', marginHorizontal: 1.5 },
  barraVertical: { width: '78%', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  valorVertical: { fontSize: 9, color: colores.textoSuave, marginBottom: 2 },
  ejeX: { flexDirection: 'row', marginTop: 4 },
  etiquetaX: { flex: 1, textAlign: 'center', fontSize: 10, color: colores.textoSuave },
  filaEtiqueta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  etiquetaH: { fontSize: 14, color: colores.texto, fontWeight: '500', flexShrink: 1 },
  valorH: { fontSize: 13, color: colores.textoSuave, fontWeight: '600', marginLeft: 8 },
  pista: { height: 12, backgroundColor: colores.grisClaro, borderRadius: radio.pill, overflow: 'hidden', marginTop: 4 },
  relleno: { height: '100%', borderRadius: radio.pill },
  detalle: { fontSize: 12, color: colores.textoSuave, marginTop: 3 },
  indicador: { flex: 1, backgroundColor: colores.superficie, borderRadius: radio.l, padding: espacio.m, borderWidth: 1, borderColor: colores.borde },
  indicadorTitulo: { fontSize: 12, color: colores.textoSuave, fontWeight: '600' },
  indicadorValor: { fontSize: 24, fontWeight: '800', marginTop: 4 },
  indicadorDetalle: { fontSize: 11, color: colores.textoSuave, marginTop: 2 },
});
