import { createContext, useEffect, useState } from 'react';
import * as authService from '../services/authService.js';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [avisoSesion, setAvisoSesion] = useState('');
  const [usuario, setUsuario] = useState(undefined);
  // Falla de red o del servidor al verificar la sesion.
  const [errorVerificacion, setErrorVerificacion] = useState(null);
  // Quien cierra sesión a propósito vuelve a la página de inicio, no al formulario de login.
  const [salio, setSalio] = useState(false);

  const estado =
    usuario === undefined ? (errorVerificacion ? 'error' : 'cargando') : usuario ? 'logueado' : 'noLogueado';

  // Solo un 401 cierra la sesion local.
  async function refresh() {
    try {
      const data = await authService.getMe();
      setErrorVerificacion(null);
      setUsuario(data.usuario);
      return 'logueado';
    } catch (error) {
      if (error?.status === 401) {
        setErrorVerificacion(null);
        setUsuario(null);
        return 'noLogueado';
      }
      setErrorVerificacion(error);
      return 'error';
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function reintentar() {
    setErrorVerificacion(null);
    return refresh();
  }

  function sesionTerminada() {
    setAvisoSesion('La sesión terminó. Iniciá sesión de nuevo para seguir.');
    setErrorVerificacion(null);
    setUsuario(null);
  }

  async function login(datos) {
    const data = await authService.login(datos);
    setAvisoSesion('');
    setSalio(false);
    setUsuario(data.usuario);
  }

  async function register(datos) {
    const data = await authService.register(datos);
    setSalio(false);
    setUsuario(data.usuario);
  }

  // El registro guiado crea la cuenta antes de terminar (para guardar descripción, color y foto)
  // y recién entra a la app cuando la persona toca "Entrar a Dialo".
  const crearCuenta = (datos) => authService.register(datos);
  function entrar(usuarioNuevo) {
    setSalio(false);
    setUsuario(usuarioNuevo);
  }

  async function logout() {
    try {
      await authService.logout();
    } finally {
      setSalio(true);
      setUsuario(null);
    }
  }

  const value = {
    usuario,
    avisoSesion,
    estado,
    salio,
    errorVerificacion,
    login,
    register,
    crearCuenta,
    entrar,
    logout,
    refresh,
    reintentar,
    sesionTerminada,
    setUsuario,
    forgotPassword: authService.forgotPassword,
    resetPassword: authService.resetPassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
