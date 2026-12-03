import { useEffect, useState } from 'react';
import { resumirEnvio, resumirRecepcion } from '../utils/streamStats.js';

export const MS_STATS = 1000;

function pistaDeJuego(room, identidadOtro, rol) {
  const participante = rol === 'host' ? room.localParticipant : room.remoteParticipants?.get(identidadOtro);
  return participante?.getTrackPublicationByName?.('juego')?.track ?? null;
}

export function useGameStats({ room, identidadOtro, rol }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    setStats(null);
    if (!room || !rol) return undefined;
    const resumir = rol === 'host' ? resumirEnvio : resumirRecepcion;
    let previo = null;
    let vigente = true;

    const medir = async () => {
      const pista = pistaDeJuego(room, identidadOtro, rol);
      const report = await pista?.getRTCStatsReport?.().catch(() => undefined);
      if (!vigente) return;
      const { resumen, crudo } = resumir(report, previo);
      previo = crudo;
      setStats(resumen);
    };
    const intervalo = setInterval(medir, MS_STATS);
    medir();

    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [room, identidadOtro, rol]);

  return stats;
}
