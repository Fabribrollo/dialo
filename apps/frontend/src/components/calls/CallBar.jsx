import { Link } from 'react-router';
import Icon from '../ui/Icon.jsx';
import { useCallTime } from '../../hooks/useCallTime.js';
import './callBar.css';

export default function CallBar({
  title, subtitle, status, desde, to, backLabel = 'Volver a la llamada', onEnd, busy, controls, onReturn,
}) {
  const time = useCallTime(desde);
  const detail = [time && status === 'En la llamada' ? null : status, time].filter(Boolean).join(' · ');
  const returnContent = <>
    <span className="call-top-icon" aria-hidden="true"><Icon name="canalVoz" size={17} /></span>
    <span className="call-top-text">
      <b title={subtitle ? title + ' · ' + subtitle : title}>{title}</b>
      {detail && <small>{detail}</small>}
    </span>
    <span className="call-top-chevron" aria-hidden="true"><Icon name="chevron" size={14} /></span>
  </>;

  return (
    <aside className="active-call-bar" aria-label="Llamada activa">
      <div className="call-top-inner">
        {to
          ? <Link className="call-top-back" to={to} onClick={onReturn} aria-label={backLabel}>{returnContent}</Link>
          : <button type="button" className="call-top-back" onClick={onReturn} aria-label={backLabel}>{returnContent}</button>}
        {controls && <span className="call-top-controls">{controls}</span>}
        <button type="button" className="ib call-top-end" aria-label="Finalizar llamada"
          onClick={onEnd} disabled={busy}><Icon name="colgar" size={19} /></button>
      </div>
    </aside>
  );
}
