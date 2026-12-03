import { useEffect, useState } from 'react';
import { REPOSO, encode, estadoDeGamepad } from '../utils/gamepadPacket.js';

export const MS_POR_ENVIO = 1000 / 60;
export const KEEPALIVE_MS = 100;

const mismoContenido = (a, b) => a !== null && a.every((byte, indice) => byte === b[indice]);

export function useGamepadSender({ room, identidadHost, activo }) {
  const [gamepad, setGamepad] = useState(null);
  const [oculto, setOculto] = useState(() => document.hidden);

  useEffect(() => {
    const actualizar = () => setOculto(document.hidden);
    document.addEventListener('visibilitychange', actualizar);
    return () => document.removeEventListener('visibilitychange', actualizar);
  }, []);

  useEffect(() => {
    if (!activo || !room || !identidadHost) return undefined;
    const opciones = { reliable: false, topic: 'gamepad', destinationIdentities: [identidadHost] };
    let secuencia = 0;
    let ultimoEnvio = -Infinity;
    let ultimaRanura = null;
    let ultimoContenido = null;
    let cuadro = null;

    const enviar = (estado, ahora) => {
      secuencia = (secuencia + 1) >>> 0;
      const bytes = encode(estado, secuencia);
      ultimoContenido = bytes.slice(4);
      ultimoEnvio = ahora;
      ultimaRanura = Math.floor(ahora / MS_POR_ENVIO);
      try {
        room.localParticipant.publishData(bytes, opciones)?.catch?.(() => {});
      } catch {
        ultimoContenido = null;
      }
    };

    const leer = (ahora) => {
      const fisico = Array.from(navigator.getGamepads?.() ?? []).find((item) => item?.mapping === 'standard');
      setGamepad(fisico ? fisico.id : null);
      if (fisico && Math.floor(ahora / MS_POR_ENVIO) !== ultimaRanura) {
        const estado = estadoDeGamepad(fisico);
        const cambio = !mismoContenido(ultimoContenido, encode(estado, 0).subarray(4));
        if (cambio || ahora - ultimoEnvio >= KEEPALIVE_MS) enviar(estado, ahora);
      }
      cuadro = requestAnimationFrame(leer);
    };
    cuadro = requestAnimationFrame(leer);

    return () => {
      cancelAnimationFrame(cuadro);
      enviar(REPOSO, performance.now());
      setGamepad(null);
    };
  }, [room, identidadHost, activo]);

  return { gamepad, oculto };
}
