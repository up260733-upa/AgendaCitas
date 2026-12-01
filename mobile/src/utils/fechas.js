// Utilidades de fechas. La API maneja la hora local del negocio sin zona horaria
// (por ejemplo "2026-12-01T10:30:00"), así que se interpretan a mano como hora local.

export const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const dos = (n) => String(n).padStart(2, '0');

/** Convierte "yyyy-MM-ddTHH:mm:ss" (o "yyyy-MM-dd") en Date local. */
export function parseFecha(valor) {
  if (valor instanceof Date) return valor;
  if (!valor) return null;
  const [f, t = '00:00:00'] = String(valor).split('T');
  const [y, m, d] = f.split('-').map(Number);
  const [h, mi, s] = t.replace('Z', '').split(':').map((x) => parseInt(x, 10) || 0);
  return new Date(y, m - 1, d, h, mi, s);
}

/** Date -> "yyyy-MM-dd" */
export function aFechaISO(date) {
  return `${date.getFullYear()}-${dos(date.getMonth() + 1)}-${dos(date.getDate())}`;
}

export function hoy() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function sumarDias(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function mismoDia(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "10:30" */
export function hora(valor) {
  const d = parseFecha(valor);
  return d ? `${dos(d.getHours())}:${dos(d.getMinutes())}` : '';
}

/** "lunes 1 de diciembre" */
export function fechaLarga(valor) {
  const d = parseFecha(valor);
  if (!d) return '';
  return `${DIAS[d.getDay()].toLowerCase()} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

/** "Lun 1 dic" */
export function fechaCorta(valor) {
  const d = parseFecha(valor);
  if (!d) return '';
  return `${DIAS_CORTOS[d.getDay()]} ${d.getDate()} ${MESES_CORTOS[d.getMonth()]}`;
}

/** "1 dic 2026" */
export function fechaConAnio(valor) {
  const d = parseFecha(valor);
  if (!d) return '';
  return `${d.getDate()} ${MESES_CORTOS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Lunes de la semana de la fecha dada. */
export function inicioSemana(date) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const dia = d.getDay();
  d.setDate(d.getDate() - (dia === 0 ? 6 : dia - 1));
  return d;
}

export function dinero(valor) {
  const n = Number(valor) || 0;
  const entero = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `$${entero}`;
}
