import Icon from '../ui/Icon.jsx';
import './callRecord.css';

export default function CallRecord({ video = false, tono = 'neutro', children }) {
  return (
    <span className={`crec crec-${tono}`}>
      <span className="crec-ic" aria-hidden="true"><Icon name={video ? 'camara' : 'telefono'} size={15} stroke={2} /></span>
      {children}
    </span>
  );
}
