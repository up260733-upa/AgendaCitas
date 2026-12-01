import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, SERVIDOR_POR_DEFECTO } from '../api/client';
import { iniciarTiempoReal, detenerTiempoReal } from '../services/tiempoReal';
import { prepararNotificaciones, limpiarNotificaciones } from '../services/notificaciones';

const AuthContext = createContext(null);

const CLAVE_SESION = 'sesion';
const CLAVE_SERVIDOR = 'servidor';

export function AuthProvider({ children }) {
  const [cargando, setCargando] = useState(true);
  const [usuario, setUsuario] = useState(null);
  const [servidor, setServidorEstado] = useState(SERVIDOR_POR_DEFECTO);

  const cerrarSesion = useCallback(async () => {
    api.setToken(null);
    setUsuario(null);
    await AsyncStorage.removeItem(CLAVE_SESION);
    await detenerTiempoReal();
    await limpiarNotificaciones();
  }, []);

  const iniciarServicios = useCallback(async (token) => {
    prepararNotificaciones();
    iniciarTiempoReal(api.getServidor(), token);
  }, []);

  // Restaurar la sesión guardada al abrir la app.
  useEffect(() => {
    (async () => {
      try {
        const srv = await AsyncStorage.getItem(CLAVE_SERVIDOR);
        if (srv) {
          api.setServidor(srv);
          setServidorEstado(api.getServidor());
        }
        const guardada = JSON.parse((await AsyncStorage.getItem(CLAVE_SESION)) || 'null');
        if (guardada?.token && new Date(guardada.expira) > new Date()) {
          api.setToken(guardada.token);
          setUsuario(guardada.usuario);
          iniciarServicios(guardada.token);
        }
      } finally {
        setCargando(false);
      }
    })();
    api.alExpirarSesion(() => cerrarSesion());
  }, [cerrarSesion, iniciarServicios]);

  const guardarSesion = useCallback(async (respuesta) => {
    api.setToken(respuesta.token);
    await AsyncStorage.setItem(CLAVE_SESION, JSON.stringify(respuesta));
    setUsuario(respuesta.usuario);
    iniciarServicios(respuesta.token);
  }, [iniciarServicios]);

  const iniciarSesion = useCallback(async (correo, password) => {
    const r = await api.post('/auth/login', { correo, password });
    await guardarSesion(r);
  }, [guardarSesion]);

  const registrarse = useCallback(async (datos) => {
    const r = await api.post('/auth/registro', datos);
    await guardarSesion(r);
  }, [guardarSesion]);

  const actualizarUsuario = useCallback(async (nuevo) => {
    setUsuario(nuevo);
    const guardada = JSON.parse((await AsyncStorage.getItem(CLAVE_SESION)) || 'null');
    if (guardada) await AsyncStorage.setItem(CLAVE_SESION, JSON.stringify({ ...guardada, usuario: nuevo }));
  }, []);

  const cambiarServidor = useCallback(async (url) => {
    api.setServidor(url);
    setServidorEstado(api.getServidor());
    await AsyncStorage.setItem(CLAVE_SERVIDOR, api.getServidor());
  }, []);

  const valor = useMemo(() => ({
    cargando,
    usuario,
    esAdmin: usuario?.rol === 'Administrador',
    servidor,
    iniciarSesion,
    registrarse,
    cerrarSesion,
    actualizarUsuario,
    cambiarServidor,
  }), [cargando, usuario, servidor, iniciarSesion, registrarse, cerrarSesion, actualizarUsuario, cambiarServidor]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
