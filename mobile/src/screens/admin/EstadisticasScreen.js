import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { api } from '../../api/client';
import { Aviso, Cargando, Segmentos, Tarjeta } from '../../components/ui';
import { BarrasDobles, BarrasHorizontales, BarrasVerticales, Indicador } from '../../components/Graficas';
import { colores, espacio, tipografia } from '../../theme';
import { aFechaISO, DIAS_CORTOS, dinero, fechaConAnio, hoy, parseFecha, sumarDias } from '../../utils/fechas';

const PERIODOS = [
  { valor: 30, texto: '30 días' },
  { valor: 90, texto: '90 días' },
  { valor: 180, texto: '6 meses' },
];

export default function EstadisticasScreen() {
  const [dias, setDias] = useState(90);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [refrescando, setRefrescando] = useState(false);
  const [vistaOcupacion, setVistaOcupacion] = useState('hora');

  const cargar = useCallback(async () => {
    const hasta = hoy();
    const desde = sumarDias(hasta, -(dias - 1));
    const q = `?desde=${aFechaISO(desde)}&hasta=${aFechaISO(hasta)}`;
    try {
      setError('');
      const [ocupacion, servicios, cancelaciones, prediccion] = await Promise.all([
        api.get(`/estadisticas/ocupacion${q}`),
        api.get(`/estadisticas/servicios${q}`),
        api.get(`/estadisticas/cancelaciones${q}`),
        api.get('/estadisticas/prediccion'),
      ]);
      setDatos({ ocupacion, servicios, cancelaciones, prediccion });
    } catch (e) {
      setError(e.message);
      setDatos((d) => d ?? null);
    }
  }, [dias]);

  useEffect(() => { cargar(); }, [cargar]);

  if (!datos && !error) return <Cargando texto="Calculando estadísticas…" />;

  const { ocupacion, servicios, cancelaciones, prediccion } = datos ?? {};
  const maxHora = ocupacion ? Math.max(...ocupacion.porHora.map((h) => h.porcentajeOcupacion)) : 0;
  const maxDia = ocupacion ? Math.max(...ocupacion.porDiaSemana.map((h) => h.porcentajeOcupacion)) : 0;

  return (
    <ScrollView
      style={{ backgroundColor: colores.fondo }}
      contentContainerStyle={{ padding: espacio.l }}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await cargar(); setRefrescando(false); }} />}
    >
      <Segmentos opciones={PERIODOS} valor={dias} onChange={setDias} />
      {error ? <Aviso tipo="error" texto={error} /> : null}

      {datos ? (
        <>
          <Text style={[tipografia.suave, { marginBottom: espacio.m }]}>
            Del {fechaConAnio(ocupacion.periodo.desde)} al {fechaConAnio(ocupacion.periodo.hasta)} · {ocupacion.periodo.diasLaborables} días laborables
          </Text>

          <View style={{ flexDirection: 'row', gap: espacio.s, marginBottom: espacio.m }}>
            <Indicador titulo="Citas" valor={servicios.totalSolicitudes} detalle="no canceladas" />
            <Indicador titulo="Ingresos" valor={dinero(servicios.ingresosTotales)} detalle="completadas" color={colores.exito} />
          </View>
          <View style={{ flexDirection: 'row', gap: espacio.s, marginBottom: espacio.l }}>
            <Indicador titulo="Cancelación" valor={`${cancelaciones.general.tasaCancelacion}%`} detalle={`${cancelaciones.general.canceladas} de ${cancelaciones.general.totalCitas}`} color={colores.peligro} />
            <Indicador titulo="Inasistencia" valor={`${cancelaciones.general.tasaInasistencia}%`} detalle={`${cancelaciones.general.noAsistio} no asistieron`} color={colores.gris} />
          </View>

          {/* 1. Horas y días pico */}
          <Tarjeta>
            <Text style={tipografia.subtitulo}>Horas y días pico</Text>
            <Text style={[tipografia.suave, { marginBottom: espacio.m }]}>
              Hora pico: <Text style={{ fontWeight: '700', color: colores.acento }}>{ocupacion.horaPico ?? '—'}</Text> ·
              Día pico: <Text style={{ fontWeight: '700', color: colores.acento }}>{ocupacion.diaPico ?? '—'}</Text>
            </Text>
            <Segmentos opciones={[{ valor: 'hora', texto: 'Por hora' }, { valor: 'dia', texto: 'Por día' }]} valor={vistaOcupacion} onChange={setVistaOcupacion} />
            {vistaOcupacion === 'hora' ? (
              <>
                <BarrasVerticales
                  datos={ocupacion.porHora.map((h) => ({ etiqueta: String(h.clave), valor: h.porcentajeOcupacion, resaltar: h.porcentajeOcupacion === maxHora }))}
                  formato={(v) => `${Math.round(v)}`}
                />
                <Text style={[tipografia.suave, { marginTop: espacio.s }]}>% de ocupación promedio por hora del día (hora de inicio de la cita).</Text>
              </>
            ) : (
              <BarrasHorizontales
                datos={ocupacion.porDiaSemana.map((d) => ({
                  etiqueta: d.etiqueta,
                  valor: d.porcentajeOcupacion,
                  resaltar: d.porcentajeOcupacion === maxDia && maxDia > 0,
                  detalle: `${d.promedioCitas} citas en promedio · ${d.totalCitas} en total`,
                }))}
                formato={(v) => `${v}%`}
                max={100}
              />
            )}
          </Tarjeta>

          {/* 2. Servicios más solicitados */}
          <Tarjeta>
            <Text style={tipografia.subtitulo}>Servicios más solicitados</Text>
            <Text style={[tipografia.suave, { marginBottom: espacio.m }]}>Número de citas y aporte a los ingresos del periodo.</Text>
            <BarrasHorizontales
              datos={servicios.servicios.map((s, i) => ({
                etiqueta: s.nombre,
                valor: s.totalSolicitudes,
                resaltar: i === 0,
                detalle: `${s.porcentajeSolicitudes}% de las citas · ${dinero(s.ingresos)} (${s.porcentajeIngresos}% de ingresos)`,
              }))}
              formato={(v) => `${v} citas`}
            />
            <Text style={[tipografia.etiqueta, { marginTop: espacio.s, marginBottom: espacio.s }]}>Aporte a ingresos</Text>
            <BarrasHorizontales
              datos={[...servicios.servicios].sort((a, b) => b.ingresos - a.ingresos).map((s) => ({ etiqueta: s.nombre, valor: s.porcentajeIngresos }))}
              formato={(v) => `${v}%`}
              color={colores.exito}
              max={100}
            />
          </Tarjeta>

          {/* 3. Cancelaciones e inasistencias */}
          <Tarjeta>
            <Text style={tipografia.subtitulo}>Cancelación e inasistencia</Text>
            <Text style={[tipografia.suave, { marginBottom: espacio.m }]}>
              Cancelación = canceladas / total. Inasistencia = no asistió / citas no canceladas.
            </Text>
            <BarrasDobles
              datos={cancelaciones.porServicio.map((s) => ({ etiqueta: s.nombre, a: s.tasaCancelacion, b: s.tasaInasistencia }))}
              leyendaA="Cancelación"
              leyendaB="Inasistencia"
            />
          </Tarjeta>

          {/* Extra: predicción */}
          <Tarjeta>
            <Text style={tipografia.subtitulo}>Demanda estimada (7 días)</Text>
            <Text style={[tipografia.suave, { marginBottom: espacio.m }]}>
              Promedio de las últimas {prediccion.semanasAnalizadas} semanas para el mismo día (barra) vs. citas ya agendadas.
            </Text>
            <BarrasVerticales
              datos={prediccion.dias.map((d) => ({
                etiqueta: `${DIAS_CORTOS[parseFecha(d.fecha).getDay()]} ${parseFecha(d.fecha).getDate()}`,
                valor: d.citasEstimadas,
              }))}
              formato={(v) => v.toFixed(1)}
              alto={110}
              color={colores.info}
            />
            <View style={{ flexDirection: 'row', marginTop: espacio.s }}>
              {prediccion.dias.map((d) => (
                <Text key={d.fecha} style={{ flex: 1, textAlign: 'center', fontSize: 11, color: colores.textoSuave }}>
                  {d.abierto ? `${d.citasAgendadas} ag.` : 'cerr.'}
                </Text>
              ))}
            </View>
          </Tarjeta>
        </>
      ) : null}
    </ScrollView>
  );
}
