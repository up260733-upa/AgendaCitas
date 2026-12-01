import { useEffect } from 'react';
import { Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { colores } from './src/theme';
import { Cargando } from './src/components/ui';
import { procesarCola } from './src/services/sinConexion';
import { eventosSync } from './src/services/eventosSync';
import { escuchar } from './src/services/tiempoReal';
import { notificarCancelacion, notificarNuevaReservaAdmin } from './src/services/notificaciones';
import { hora, fechaCorta } from './src/utils/fechas';

import LoginScreen from './src/screens/auth/LoginScreen';
import RegistroScreen from './src/screens/auth/RegistroScreen';
import ServiciosScreen from './src/screens/cliente/ServiciosScreen';
import ReservarScreen from './src/screens/cliente/ReservarScreen';
import ConfirmarScreen from './src/screens/cliente/ConfirmarScreen';
import MisCitasScreen from './src/screens/cliente/MisCitasScreen';
import PerfilScreen from './src/screens/PerfilScreen';
import AgendaScreen from './src/screens/admin/AgendaScreen';
import CitaDetalleScreen from './src/screens/admin/CitaDetalleScreen';
import EstadisticasScreen from './src/screens/admin/EstadisticasScreen';
import NegocioScreen from './src/screens/admin/NegocioScreen';
import ServiciosAdminScreen from './src/screens/admin/ServiciosAdminScreen';
import ServicioFormScreen from './src/screens/admin/ServicioFormScreen';
import HorariosScreen from './src/screens/admin/HorariosScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const tema = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: colores.primario, background: colores.fondo, card: colores.superficie, text: colores.texto, border: colores.borde },
};

const opcionesStack = {
  headerTintColor: colores.primario,
  headerTitleStyle: { color: colores.texto, fontWeight: '700' },
  headerBackTitle: 'Atrás',
  contentStyle: { backgroundColor: colores.fondo },
};

const icono = (nombre) => ({ color, size, focused }) => (
  <Ionicons name={focused ? nombre : `${nombre}-outline`} size={size} color={color} />
);

const opcionesTabs = {
  headerShown: false,
  tabBarActiveTintColor: colores.primario,
  tabBarInactiveTintColor: colores.gris,
  tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
};

// ---------- Cliente ----------
function ReservarStack() {
  return (
    <Stack.Navigator screenOptions={opcionesStack}>
      <Stack.Screen name="Servicios" component={ServiciosScreen} options={{ title: 'Servicios' }} />
      <Stack.Screen name="Reservar" component={ReservarScreen} options={{ title: 'Elige horario' }} />
      <Stack.Screen name="Confirmar" component={ConfirmarScreen} options={{ title: 'Confirmar reserva' }} />
    </Stack.Navigator>
  );
}

function MisCitasStack() {
  return (
    <Stack.Navigator screenOptions={opcionesStack}>
      <Stack.Screen name="MisCitas" component={MisCitasScreen} options={{ title: 'Mis citas' }} />
    </Stack.Navigator>
  );
}

function PerfilStack() {
  return (
    <Stack.Navigator screenOptions={opcionesStack}>
      <Stack.Screen name="Perfil" component={PerfilScreen} options={{ title: 'Perfil' }} />
    </Stack.Navigator>
  );
}

function ClienteTabs() {
  const { usuario } = useAuth();

  // Cuando vuelve la conexión se envían las cancelaciones guardadas sin internet.
  useEffect(() => {
    let anterior = null;
    const sincronizar = async () => {
      const r = await procesarCola(usuario.id);
      r.enviadas.forEach(({ cita }) => cita && notificarCancelacion(cita));
      if (r.enviadas.length || r.conflictos.length) {
        eventosSync.emitir(r);
        const partes = [];
        if (r.enviadas.length) partes.push(`Se enviaron ${r.enviadas.length} cancelación(es) pendientes.`);
        r.conflictos.forEach((c) => partes.push(`• ${c.accion.servicio} (${fechaCorta(c.accion.inicio)} ${hora(c.accion.inicio)}): ${c.mensaje}`));
        Alert.alert(r.conflictos.length ? 'Sincronización con conflictos' : 'Sincronizado', partes.join('\n'));
      }
    };
    const quitar = NetInfo.addEventListener((estado) => {
      const conectado = estado.isConnected !== false && estado.isInternetReachable !== false;
      if (conectado && anterior !== true) sincronizar();
      anterior = conectado;
    });
    return quitar;
  }, [usuario.id]);

  return (
    <Tab.Navigator screenOptions={opcionesTabs}>
      <Tab.Screen name="ReservarTab" component={ReservarStack} options={{ title: 'Reservar', tabBarIcon: icono('cut') }} />
      <Tab.Screen name="MisCitasTab" component={MisCitasStack} options={{ title: 'Mis citas', tabBarIcon: icono('calendar') }} />
      <Tab.Screen name="PerfilTab" component={PerfilStack} options={{ title: 'Perfil', tabBarIcon: icono('person') }} />
    </Tab.Navigator>
  );
}

// ---------- Administrador ----------
function AgendaStack() {
  return (
    <Stack.Navigator screenOptions={opcionesStack}>
      <Stack.Screen name="Agenda" component={AgendaScreen} options={{ title: 'Agenda' }} />
      <Stack.Screen name="CitaDetalle" component={CitaDetalleScreen} options={{ title: 'Detalle de cita' }} />
    </Stack.Navigator>
  );
}

function EstadisticasStack() {
  return (
    <Stack.Navigator screenOptions={opcionesStack}>
      <Stack.Screen name="Estadisticas" component={EstadisticasScreen} options={{ title: 'Estadísticas' }} />
    </Stack.Navigator>
  );
}

function NegocioStack() {
  return (
    <Stack.Navigator screenOptions={opcionesStack}>
      <Stack.Screen name="Negocio" component={NegocioScreen} options={{ title: 'Mi negocio' }} />
      <Stack.Screen name="ServiciosAdmin" component={ServiciosAdminScreen} options={{ title: 'Servicios' }} />
      <Stack.Screen name="ServicioForm" component={ServicioFormScreen} options={{ title: 'Servicio' }} />
      <Stack.Screen name="Horarios" component={HorariosScreen} options={{ title: 'Horarios' }} />
    </Stack.Navigator>
  );
}

function AdminTabs() {
  // Aviso de nuevas reservas en tiempo real (SignalR) como notificación local.
  useEffect(() => escuchar('NuevaReserva', (c) => notificarNuevaReservaAdmin(c)), []);

  return (
    <Tab.Navigator screenOptions={opcionesTabs}>
      <Tab.Screen name="AgendaTab" component={AgendaStack} options={{ title: 'Agenda', tabBarIcon: icono('today') }} />
      <Tab.Screen name="EstadisticasTab" component={EstadisticasStack} options={{ title: 'Estadísticas', tabBarIcon: icono('stats-chart') }} />
      <Tab.Screen name="NegocioTab" component={NegocioStack} options={{ title: 'Negocio', tabBarIcon: icono('storefront') }} />
      <Tab.Screen name="PerfilTab" component={PerfilStack} options={{ title: 'Perfil', tabBarIcon: icono('person') }} />
    </Tab.Navigator>
  );
}

// ---------- Raíz ----------
function Raiz() {
  const { cargando, usuario, esAdmin } = useAuth();
  if (cargando) return <Cargando texto="Abriendo…" />;

  if (!usuario) {
    return (
      <Stack.Navigator screenOptions={opcionesStack}>
        <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
        <Stack.Screen name="Registro" component={RegistroScreen} options={{ title: 'Crear cuenta' }} />
      </Stack.Navigator>
    );
  }
  return esAdmin ? <AdminTabs /> : <ClienteTabs />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <NavigationContainer theme={tema}>
          <StatusBar style="dark" />
          <Raiz />
        </NavigationContainer>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
