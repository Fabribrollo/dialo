import { useState } from 'react';
import CallRing from '../ui/CallRing.jsx';
import Icon from '../ui/Icon.jsx';
import './incomingCallCard.css';

export default function IncomingCallCard({ aviso, onClose }) {
  const [busy, setBusy] = useState(false);
  async function run(fn) {
    if (busy) return;
    setBusy(true);
    try { await fn?.(); onClose(false); } catch { setBusy(false); }
  }
  const acciones = [
    ['Rechazar', 'colgar', 'icc-reject', aviso.onRechazar],
    ...(aviso.video ? [['Solo voz', 'telefono', 'icc-voice', aviso.onSoloVoz]] : []),
    ['Atender', aviso.video ? 'camara' : 'telefono', 'icc-accept', aviso.onAtender],
  ];
  return (
    <li className="icc lg dk" aria-label={aviso.titulo}>
      <button type="button" className="icc-mute pr" aria-label="Silenciar llamada entrante" disabled={busy} onClick={() => onClose()}><Icon name="notificacionesSilenciadas" size={15} /></button>
      <CallRing nombre={aviso.nombre} foto={aviso.foto} size={72} />
      <strong className="icc-title">{aviso.titulo}</strong>
      <span className="icc-actions">
        {acciones.map(([label, icono, clase, fn]) => (
          <span key={label} className="icc-action">
            <button type="button" className={`icc-btn pr ${clase}`} aria-label={label} disabled={busy} onClick={() => run(fn)}><Icon name={icono} size={22} /></button>
            <span aria-hidden="true">{label}</span>
          </span>
        ))}
      </span>
    </li>
  );
}
