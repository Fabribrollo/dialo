import Avatar from './Avatar.jsx';
import './callRing.css';

export default function CallRing({ nombre, foto, size = 72, ringing = true }) {
  return (
    <span className="cring" style={{ '--cring': `${size}px` }}>
      {ringing && <><span className="cring-wave" aria-hidden="true" /><span className="cring-wave cring-late" aria-hidden="true" /></>}
      <Avatar nombre={nombre} foto={foto} size={size} />
    </span>
  );
}
