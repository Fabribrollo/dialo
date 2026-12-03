import { useEffect, useRef } from 'react';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';

export function SpeakingIcon() {
  return (
    <svg width="16" height="12" viewBox="0 0 20 16" aria-hidden="true" style={{ fill: 'currentColor' }}>
      <rect x=".25" y="5" width="3" height="6" rx="1.5" /><rect x="5.75" y="1" width="3" height="14" rx="1.5" /><rect x="11.25" y="4" width="3" height="8" rx="1.5" /><rect x="16.75" y="6" width="3" height="4" rx="1.5" />
    </svg>
  );
}

function Video({ track, label, contain = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const elemento = ref.current;
    if (!track || !elemento) return undefined;
    track.attach(elemento);
    return () => { track.detach(elemento); };
  }, [track]);
  return <video ref={ref} className={contain ? 'ct-contain' : ''} autoPlay playsInline muted aria-label={label} />;
}

export function ScreenTile({ persona, onStop, onClick }) {
  const propia = persona.local;
  return (
    <figure className={`ct ct-screen ${propia ? 'ct-screen-own' : ''}`}>
      {onClick && <button type="button" className="ct-hit" aria-label="Achicar pantalla compartida" onClick={onClick} />}
      {propia ? (
        <div className="ct-own">
          <span className="ct-own-ic" aria-hidden="true"><Icon name="pantalla" size={24} stroke={1.9} /></span>
          <b>Estás compartiendo tu pantalla</b>
          {onStop && <button type="button" className="pr ct-stop" onClick={onStop}>Dejar de compartir pantalla</button>}
        </div>
      ) : (
        <Video track={persona.videoPantalla} label={`Pantalla de ${persona.nombre}`} contain />
      )}
      <figcaption className="ct-screen-tag"><Icon name="pantalla" size={15} stroke={2} />{propia ? 'Tu pantalla' : `Pantalla de ${persona.nombre}`}</figcaption>
    </figure>
  );
}

export function ScreenThumb({ persona, onClick }) {
  return (
    <button type="button" className="pr ct ct-thumb" aria-label={persona.local ? 'Ver tu pantalla' : `Ver pantalla de ${persona.nombre}`} onClick={onClick}>
      {persona.local ? <span className="ct-thumb-ic" aria-hidden="true"><Icon name="pantalla" size={22} stroke={1.9} /></span> : <Video track={persona.videoPantalla} label="" contain />}
      <span className="ct-tag"><Icon name="pantalla" size={13} stroke={2.2} />{persona.local ? 'Tu pantalla' : persona.nombre}</span>
    </button>
  );
}

export default function CallTile({ persona, big = false, onClick, onScreen }) {
  const nombre = `${persona.nombre}${persona.local ? ' (vos)' : ''}`;
  return (
    <figure className={`ct ${persona.hablando ? 'is-speaking' : ''}`}>
      {onClick && <button type="button" className="ct-hit" aria-label={`Ver a ${persona.nombre} en grande`} onClick={onClick} />}
      {persona.video
        ? <Video track={persona.video} label={`Cámara de ${persona.nombre}`} />
        : <Avatar nombre={persona.nombre} foto={persona.foto} size={big ? 64 : 44} dark={persona.local} />}
      <figcaption className="ct-tag">
        {persona.hablando && <span className="ct-speaking"><SpeakingIcon /></span>}
        {nombre}
      </figcaption>
      {persona.microfono === false && <span className="ct-muted" role="img" aria-label="Silenciado"><Icon name="silenciado" size={14} stroke={2.1} /></span>}
      {(persona.videoPantalla || (persona.local && persona.pantalla)) && onScreen && (
        <button type="button" className="pr ct-see" onClick={onScreen} aria-label={`Ver pantalla de ${persona.nombre}`}><Icon name="pantalla" size={13} stroke={2.2} />Ver pantalla</button>
      )}
    </figure>
  );
}

export function MoreTile({ count, onClick }) {
  return (
    <button type="button" className="pr ct ct-more" onClick={onClick}>
      <span className="ct-more-n">+{count}</span>
      <span className="ct-more-l">Ver todos</span>
    </button>
  );
}
