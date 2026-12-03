import { useGameStats } from '../../hooks/useGameStats.js';

const LIMITACIONES = { none: 'Sin límite', cpu: 'Límite: CPU', bandwidth: 'Límite: red', other: 'Límite: otro' };

const mbps = (kbps) => (kbps === null ? '– Mbps' : `${(kbps / 1000).toFixed(1)} Mbps`);
const ms = (valor) => (valor === null ? '– ms' : `${valor} ms`);

export function textoStats(stats, rol) {
  if (!stats) return [];
  if (rol === 'host') {
    return [
      `${stats.fps} fps`,
      mbps(stats.kbps),
      `RTT ${ms(stats.rtt)}`,
      LIMITACIONES[stats.limitacion] ?? `Límite: ${stats.limitacion}`,
      stats.codificador,
    ].filter(Boolean);
  }
  return [
    `${stats.fps} fps`,
    mbps(stats.kbps),
    `RTT ${ms(stats.rtt)}`,
    `Pérdida ${stats.perdida}%`,
    `Buffer ${ms(stats.buffer)}`,
  ];
}

export default function RemotePlayStats({ room, identidadOtro, rol }) {
  const stats = useGameStats({ room, identidadOtro, rol });
  const partes = textoStats(stats, rol);
  if (!rol || partes.length === 0) return null;
  return (
    <div className="rp-stats" aria-label="Rendimiento del juego">
      {partes.map((parte) => <span key={parte}>{parte}</span>)}
    </div>
  );
}
