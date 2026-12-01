import {Link} from 'react-router';
import Icon from '../ui/Icon.jsx';
import {SpeakingIcon} from './CallTile.jsx';
import {useCallTime} from '../../hooks/useCallTime.js';
import './callBar.css';
export default function CallBar({title,subtitle,status,desde,to,backLabel='Volver a la llamada',onEnd,busy,controls,onReturn}){
 const time=useCallTime(desde);const detalle=[subtitle,time].filter(Boolean).join(' · ');
 return <aside className="active-call-bar" aria-label="Llamada activa"><div className="lg dk call-top-inner">
  <span className="call-top-icon" aria-hidden="true"><SpeakingIcon/></span>
  <span className="call-top-text"><b><span>{status}</span> · <span title={title}>{title}</span></b>{detalle&&<span>{detalle}</span>}</span>
  <span className="call-top-controls">{controls}</span>
  <Link className="pr call-top-back" to={to} onClick={onReturn}>{backLabel}</Link>
  <button type="button" className="ib pr call-top-end" aria-label="Finalizar llamada" onClick={onEnd} disabled={busy}><Icon name="cerrarSesion" size={18} stroke={2.2}/></button>
 </div></aside>;
}
