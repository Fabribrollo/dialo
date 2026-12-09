import { Link } from 'react-router';
import Icon from '../ui/Icon.jsx';
import { SpeakingIcon } from './CallTile.jsx';
import { useCallTime } from '../../hooks/useCallTime.js';
import './callBar.css';

export default function CallBar({
  title, subtitle, status, desde, to, backLabel = 'Volver a la llamada', onEnd, busy, controls, onReturn,
}) {
  const time = useCallTime(desde);
  const detail = [time && status === 'En la llamada' ? null : status, time].filter(Boolean).join(' · ');
  const volver = <><span className="call-top-back-text">{backLabel}</span><span className="call-top-back-ic" aria-hidden="true"><Icon name="chevron" size={16} /></span></>;

  return (
    <aside className="active-call-bar" aria-label="Llamada activa">
      <div className="lg dk call-top-inner" tabIndex={0}>
        <span className="call-top-icon" aria-hidden="true"><SpeakingIcon /></span>
        <span className="call-top-text">
          <b title={subtitle ? title + ' · ' + subtitle : title}>{title}</b>
          {detail && <small>{detail}</small>}
        </span>
        <span className="call-top-more"><span className="call-top-more-in">
          {controls && <span className="call-top-controls">{controls}</span>}
          {to
            ? <Link className="pr call-top-back" to={to} onClick={onReturn} aria-label={backLabel}>{volver}</Link>
            : <button type="button" className="pr call-top-back" onClick={onReturn} aria-label={backLabel}>{volver}</button>}
          <button type="button" className="ib pr call-top-end" aria-label="Finalizar llamada"
            onClick={onEnd} disabled={busy}><Icon name="cerrarSesion" size={18} stroke={2.2} /></button>
        </span></span>
      </div>
    </aside>
  );
}
