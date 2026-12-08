import { useEffect, useId, useRef, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import CallTile, { MoreTile, ScreenThumb, ScreenTile } from './CallTile.jsx';

const TIRA = 6;
const GRILLA = 9;

function columnas(n) {
  if (n <= 1) return 1;
  if (n <= 4) return 2;
  return 3;
}

export default function CallStage({ personas }) {
  const [foco, setFoco] = useState(null);
  const [todos, setTodos] = useState(false);
  const [grilla, setGrilla] = useState(false);
  const [mostrarMiniaturas, setMostrarMiniaturas] = useState(true);
  const miniaturasId = useId();
  const pantallas = personas.filter((p) => p.videoPantalla || (p.local && p.pantalla));
  const ids = pantallas.map((p) => p.idUsuario).join(',');
  const previas = useRef(ids);

  useEffect(() => {
    const antes = new Set(previas.current.split(',').filter(Boolean));
    const nueva = pantallas.find((p) => !antes.has(String(p.idUsuario)));
    if (nueva) { setGrilla(false); setFoco({ tipo: 'pantalla', id: nueva.idUsuario }); }
    previas.current = ids;
  }, [ids]);

  const buscada = foco && (foco.tipo === 'pantalla' ? pantallas : personas).find((p) => p.idUsuario === foco.id);
  const actual = buscada ? foco : !grilla && pantallas[0] ? { tipo: 'pantalla', id: pantallas[0].idUsuario } : null;
  const elegida = buscada ?? (actual ? pantallas[0] : null);

  if (elegida) {
    const otrasPantallas = pantallas.filter((p) => actual.tipo !== 'pantalla' || p !== elegida);
    const gente = personas.filter((p) => actual.tipo !== 'persona' || p !== elegida);
    const lugar = Math.max(0, TIRA - otrasPantallas.length);
    const visibles = gente.length > lugar ? gente.slice(0, Math.max(0, lugar - 1)) : gente;
    const resto = gente.length - visibles.length;
    const volver = () => {
      setFoco(null);
      setGrilla(true);
      setMostrarMiniaturas(true);
    };
    return (
      <div className="cs-stage" role="group" aria-label="Video de la llamada">
        <div className="cs-focus" data-audio-only={actual.tipo === 'persona' && !elegida.video ? '' : undefined}>
          {actual.tipo === 'pantalla'
            ? <ScreenTile persona={elegida} onClick={volver} />
            : <CallTile persona={elegida} big onClick={volver} etiqueta="Volver a la cuadrícula" />}
          <div className="cs-focus-tools">
            {gente.length + otrasPantallas.length > 0 && (
              <button
                type="button"
                className="pr cs-grid-btn cs-thumbnails-toggle"
                aria-label={mostrarMiniaturas ? 'Ocultar participantes' : 'Mostrar participantes'}
                aria-controls={miniaturasId}
                aria-expanded={mostrarMiniaturas}
                onClick={() => setMostrarMiniaturas((visible) => !visible)}
              >
                <Icon name="amigos" size={20} stroke={2.1} />
              </button>
            )}
            <button type="button" className="pr cs-grid-btn" aria-label="Ver cámaras" title="Ver cámaras" onClick={volver}>
              <Icon name="grilla" size={17} stroke={2.1} />
            </button>
          </div>
        </div>
        <div id={miniaturasId} className={`cs-strip${mostrarMiniaturas ? '' : ' cs-strip-collapsed'}`}>
          {otrasPantallas.map((p) => <ScreenThumb key={`p${p.idUsuario}`} persona={p} onClick={() => setFoco({ tipo: 'pantalla', id: p.idUsuario })} />)}
          {visibles.map((p) => <CallTile key={p.idUsuario} persona={p} onClick={() => setFoco({ tipo: 'persona', id: p.idUsuario })} />)}
          {resto > 0 && <MoreTile count={resto} onClick={() => { volver(); setTodos(true); }} />}
        </div>
      </div>
    );
  }

  const total = pantallas.length + personas.length;
  const corta = !todos && total > GRILLA;
  const visibles = corta ? personas.slice(0, Math.max(0, GRILLA - 1 - pantallas.length)) : personas;
  return (
    <div
      className="cs-grid"
      data-audio-only={total > 0 && pantallas.length === 0 && !personas.some((p) => p.video) ? total : undefined}
      role="group"
      aria-label="Video de la llamada"
      style={{ '--cols': columnas(corta ? GRILLA : total) }}
    >
      {pantallas.map((p) => (
        <ScreenTile key={`p${p.idUsuario}`} persona={p} etiqueta={p.local ? 'Ver tu pantalla en grande' : `Ver pantalla de ${p.nombre} en grande`} onClick={() => setFoco({ tipo: 'pantalla', id: p.idUsuario })} />
      ))}
      {visibles.map((p) => (
        <CallTile key={p.idUsuario} persona={p} big onClick={() => setFoco({ tipo: 'persona', id: p.idUsuario })} />
      ))}
      {corta && <MoreTile count={personas.length - visibles.length} onClick={() => setTodos(true)} />}
    </div>
  );
}
