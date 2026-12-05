import { useCallback, useEffect, useRef, useState } from 'react';
import { enviarJuego, escucharJuego } from '../utils/gameProtocol.js';
import { useGameStream } from './useGameStream.js';
import { useGamepadReceiver } from './useGamepadReceiver.js';

export function useRemotePlayHost({ room, identidadOtro }) {
  const puedeHostear = window.dialoDesktop?.puedeHostear === true;
  const stream = useGameStream({ room: puedeHostear ? room : null });
  const [fase, setFase] = useState('transmitiendo');
  const [control, setControl] = useState('libre');
  const [gamepadInvitado, setGamepadInvitado] = useState(null);
  const [ventana, setVentana] = useState(null);
  const [error, setError] = useState('');
  const estado = stream.transmitiendo ? fase : 'inactivo';
  const actual = useRef({ estado, control });
  actual.current = { estado, control };

  const receptor = useGamepadReceiver({ room, identidadInvitado: identidadOtro, activo: estado === 'jugando' });

  const soltarInvitado = useCallback(() => {
    window.dialoDesktop?.pad.desconectar().catch(() => {});
    setGamepadInvitado(null);
    setFase('transmitiendo');
  }, []);

  useEffect(() => {
    if (stream.transmitiendo) return;
    window.dialoDesktop?.pad.desconectar().catch(() => {});
    setFase('transmitiendo');
    setControl('libre');
    setGamepadInvitado(null);
    setVentana(null);
  }, [stream.transmitiendo]);

  useEffect(() => {
    if (!puedeHostear || !room || !identidadOtro) return;
    enviarJuego(room, identidadOtro, { tipo: 'estado', estado, control });
  }, [puedeHostear, room, identidadOtro, estado, control]);

  useEffect(() => {
    if (!puedeHostear || !room || !identidadOtro) return undefined;
    const alEntrar = (participante) => {
      if (participante?.identity === identidadOtro) enviarJuego(room, identidadOtro, { tipo: 'estado', ...actual.current });
    };
    const alSalir = (participante) => {
      if (participante?.identity === identidadOtro && ['jugando', 'pausado'].includes(actual.current.estado)) soltarInvitado();
    };
    const dejarDeEscuchar = escucharJuego(room, identidadOtro, async (mensaje) => {
      const { estado: ahora, control: permiso } = actual.current;
      if (mensaje.tipo === 'unirme' && ahora === 'transmitiendo' && permiso === 'libre') {
        try {
          await window.dialoDesktop.pad.conectar();
        } catch (e) {
          setError(e?.message?.includes('ViGEmBus') ? 'Falta el driver ViGEmBus para el control virtual' : 'No se pudo crear el control virtual');
          return;
        }
        setGamepadInvitado(mensaje.gamepad ?? null);
        setFase('jugando');
      }
      if (mensaje.tipo === 'salir' && ['jugando', 'pausado'].includes(ahora)) soltarInvitado();
    });
    room.on('participantConnected', alEntrar);
    room.on('participantDisconnected', alSalir);
    return () => {
      dejarDeEscuchar();
      room.off('participantConnected', alEntrar);
      room.off('participantDisconnected', alSalir);
    };
  }, [puedeHostear, room, identidadOtro, soltarInvitado]);

  const transmitir = useCallback(async (elegida) => {
    setError('');
    if (!(await (stream.transmitiendo ? stream.cambiar : stream.empezar)(elegida.id))) return false;
    setVentana(elegida);
    return true;
  }, [stream.transmitiendo, stream.cambiar, stream.empezar]);

  return {
    puedeHostear,
    estado,
    control,
    gamepadInvitado,
    ventana,
    ventanas: stream.ventanas,
    cargarVentanas: stream.cargarVentanas,
    sinAudio: stream.sinAudio,
    calidad: stream.calidad,
    elegirCalidad: stream.elegirCalidad,
    recibiendo: receptor.recibiendo,
    error: error || stream.error,
    transmitir,
    pausar: () => estado === 'jugando' && setFase('pausado'),
    reanudar: () => estado === 'pausado' && setFase('jugando'),
    quitarControl: () => {
      if (estado === 'inactivo') return;
      setControl('quitado');
      soltarInvitado();
    },
    devolverControl: () => setControl('libre'),
    dejarDeTransmitir: stream.cortar,
  };
}
