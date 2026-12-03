import { useEffect, useState } from 'react';
import { REPOSO, decode } from '../utils/gamepadPacket.js';

export const TOPE_POR_SEGUNDO = 120;
export const MS_RECIBIENDO = 500;
const EVENTO_DATOS = 'dataReceived';

export function esMasNueva(secuencia, ultima) {
  if (ultima === null) return true;
  const diferencia = (secuencia - ultima) >>> 0;
  return diferencia !== 0 && diferencia < 0x80000000;
}

export function useGamepadReceiver({ room, identidadInvitado, activo }) {
  const [recibiendo, setRecibiendo] = useState(false);
  const [descartados, setDescartados] = useState(0);

  useEffect(() => {
    const pad = window.dialoDesktop?.puedeHostear === true ? window.dialoDesktop.pad : null;
    if (!room || !identidadInvitado || !activo || !pad) return undefined;
    const llegadas = [];
    let ultima = null;
    let temporizador = null;

    const descartar = () => setDescartados((cantidad) => cantidad + 1);
    const alRecibir = (payload, participant, _kind, topic) => {
      if (topic !== 'gamepad' || participant?.identity !== identidadInvitado) return;
      const ahora = performance.now();
      while (llegadas.length > 0 && ahora - llegadas[0] >= 1000) llegadas.shift();
      if (llegadas.length >= TOPE_POR_SEGUNDO) return descartar();
      llegadas.push(ahora);
      const estado = decode(payload);
      if (!estado || !esMasNueva(estado.secuencia, ultima)) return descartar();
      ultima = estado.secuencia;
      pad.actualizar({ botones: estado.botones, ejes: estado.ejes, gatillos: estado.gatillos });
      setRecibiendo(true);
      clearTimeout(temporizador);
      temporizador = setTimeout(() => setRecibiendo(false), MS_RECIBIENDO);
    };

    room.on(EVENTO_DATOS, alRecibir);
    return () => {
      room.off(EVENTO_DATOS, alRecibir);
      clearTimeout(temporizador);
      setRecibiendo(false);
      pad.actualizar({ botones: REPOSO.botones, ejes: [...REPOSO.ejes], gatillos: [...REPOSO.gatillos] });
    };
  }, [room, identidadInvitado, activo]);

  return { recibiendo, descartados };
}
