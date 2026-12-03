import { useCallback, useEffect, useState } from 'react';
import { esPistaDeJuego, minimizarBuffer } from '../utils/gameLatency.js';
import { enviarJuego, escucharJuego } from '../utils/gameProtocol.js';
import { useGamepadSender } from './useGamepadSender.js';

const INICIAL = { estado: 'inactivo', control: 'libre' };

function primerGamepad() {
  return Array.from(navigator.getGamepads?.() ?? []).find((gamepad) => gamepad?.mapping === 'standard') ?? null;
}

export function useRemotePlayGuest({ room, identidadOtro }) {
  const [remoto, setRemoto] = useState(INICIAL);
  const [unido, setUnido] = useState(false);
  const [esperandoGamepad, setEsperandoGamepad] = useState(false);
  const sender = useGamepadSender({ room, identidadHost: identidadOtro, activo: unido && remoto.estado === 'jugando' });

  useEffect(() => {
    setRemoto(INICIAL);
    if (!room || !identidadOtro) return undefined;
    return escucharJuego(room, identidadOtro, (mensaje) => {
      if (mensaje.tipo === 'estado') setRemoto({ estado: mensaje.estado, control: mensaje.control });
    });
  }, [room, identidadOtro]);

  useEffect(() => {
    if (!room || !identidadOtro) return undefined;
    const ajustar = (track, publicacion, participante) => {
      if (esPistaDeJuego(publicacion, participante, identidadOtro)) minimizarBuffer(track?.receiver);
    };
    const otro = room.remoteParticipants?.get(identidadOtro);
    otro?.trackPublications?.forEach((publicacion) => ajustar(publicacion.track, publicacion, otro));
    room.on('trackSubscribed', ajustar);
    return () => room.off('trackSubscribed', ajustar);
  }, [room, identidadOtro]);

  useEffect(() => {
    if (remoto.estado === 'jugando' || remoto.estado === 'pausado') return;
    setUnido(false);
    setEsperandoGamepad(false);
  }, [remoto.estado]);

  const pedirUnirme = useCallback((gamepad) => {
    setEsperandoGamepad(false);
    setUnido(true);
    enviarJuego(room, identidadOtro, { tipo: 'unirme', gamepad: gamepad.id.slice(0, 64) });
  }, [room, identidadOtro]);

  useEffect(() => {
    if (!esperandoGamepad) return undefined;
    const alConectar = () => {
      const gamepad = primerGamepad();
      if (gamepad) pedirUnirme(gamepad);
    };
    window.addEventListener('gamepadconnected', alConectar);
    return () => window.removeEventListener('gamepadconnected', alConectar);
  }, [esperandoGamepad, pedirUnirme]);

  const unirme = useCallback(() => {
    const gamepad = primerGamepad();
    if (gamepad) pedirUnirme(gamepad);
    else setEsperandoGamepad(true);
  }, [pedirUnirme]);

  const salir = useCallback(() => {
    setUnido(false);
    setEsperandoGamepad(false);
    enviarJuego(room, identidadOtro, { tipo: 'salir' });
  }, [room, identidadOtro]);

  return {
    estado: remoto.estado,
    control: remoto.control,
    unido,
    esperandoGamepad,
    gamepad: sender.gamepad,
    oculto: sender.oculto,
    unirme,
    salir,
  };
}
