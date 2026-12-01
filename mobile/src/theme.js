export const colores = {
  primario: '#1F3A5F',
  primarioClaro: '#E8EEF6',
  acento: '#D9922E',
  acentoClaro: '#FBF1E3',
  fondo: '#F5F6F8',
  superficie: '#FFFFFF',
  texto: '#1B1F24',
  textoSuave: '#5F6B7A',
  borde: '#DDE2E8',
  exito: '#2E7D4F',
  exitoClaro: '#E3F3EA',
  peligro: '#C0392B',
  peligroClaro: '#FBE7E5',
  aviso: '#B7791F',
  avisoClaro: '#FDF3DC',
  info: '#2B6CB0',
  infoClaro: '#E3EEFA',
  gris: '#8A94A3',
  grisClaro: '#EEF0F3',
};

export const espacio = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };

export const radio = { s: 6, m: 10, l: 16, pill: 999 };

export const tipografia = {
  titulo: { fontSize: 24, fontWeight: '700', color: colores.texto },
  subtitulo: { fontSize: 18, fontWeight: '600', color: colores.texto },
  cuerpo: { fontSize: 15, color: colores.texto },
  suave: { fontSize: 13, color: colores.textoSuave },
  etiqueta: { fontSize: 12, fontWeight: '600', color: colores.textoSuave, textTransform: 'uppercase', letterSpacing: 0.5 },
};

/** Colores y texto para cada estado de cita. */
export const estados = {
  Pendiente: { texto: 'Pendiente', color: colores.aviso, fondo: colores.avisoClaro },
  Confirmada: { texto: 'Confirmada', color: colores.info, fondo: colores.infoClaro },
  Completada: { texto: 'Completada', color: colores.exito, fondo: colores.exitoClaro },
  Cancelada: { texto: 'Cancelada', color: colores.peligro, fondo: colores.peligroClaro },
  NoAsistio: { texto: 'No asistió', color: colores.gris, fondo: colores.grisClaro },
};
