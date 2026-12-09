import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useCallParticipants } from '../../hooks/useCallParticipants.js';
import Icon from '../ui/Icon.jsx';
import Menu from '../ui/Menu.jsx';
import './channelRail.css';

function VoiceCount({ idCanal, onCount }) {
  const { items } = useCallParticipants(idCanal);
  useEffect(() => { onCount(idCanal, items.length); }, [idCanal, items.length, onCount]);
  return null;
}

export default function ChannelRail({ items, base, selectedId, children, siempreLista = false }) {
  const textos = items.filter((c) => c.tipo === 'TEXTO');
  const voces = items.filter((c) => c.tipo !== 'TEXTO');
  const index = textos.findIndex((c) => c.id === selectedId);
  const strip = useRef(null);
  const [bordes, setBordes] = useState({ izq: false, der: false, sobra: false });
  const [menu, setMenu] = useState(false);
  const [cuentas, setCuentas] = useState({});
  const contar = useCallback((id, n) => setCuentas((c) => (c[id] === n ? c : { ...c, [id]: n })), []);

  function medir() {
    const el = strip.current;
    if (!el) return;
    const izq = el.scrollLeft > 4, der = el.scrollLeft + el.clientWidth < el.scrollWidth - 4, sobra = el.scrollWidth > el.clientWidth + 4;
    setBordes((b) => (b.izq === izq && b.der === der && b.sobra === sobra ? b : { izq, der, sobra }));
  }

  useEffect(() => {
    const el = strip.current;
    if (!el) return undefined;
    const activo = el.querySelector('[aria-current="page"]');
    if (activo) { const caja = el.getBoundingClientRect(), item = activo.getBoundingClientRect(); el.scrollLeft += item.left - caja.left - (caja.width - item.width) / 2; }
    medir();
    const rueda = (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) { e.preventDefault(); el.scrollLeft += e.deltaY; } };
    el.addEventListener('wheel', rueda, { passive: false });
    const observador = typeof ResizeObserver === 'function' ? new ResizeObserver(medir) : null;
    [el, ...el.children].forEach((nodo) => observador?.observe(nodo));
    window.addEventListener('resize', medir);
    return () => { el.removeEventListener('wheel', rueda); window.removeEventListener('resize', medir); observador?.disconnect(); };
  }, [selectedId, items.length]);

  useEffect(() => setMenu(false), [selectedId]);
  useEffect(() => { if (!bordes.sobra && !siempreLista) setMenu(false); }, [bordes.sobra, siempreLista]);

  return (
    <nav className="chr" aria-label="Canales de la comunidad">
      <div ref={strip} className={`chr-strip ${bordes.izq ? 'fade-l' : ''} ${bordes.der ? 'fade-r' : ''}`} onScroll={medir}>
        {textos.length > 0 && (
          <div className="lg nr chr-text">
            <span className={`lens lg dk chr-lens ${index < 0 ? 'is-off' : ''}`} style={{ transform: `translateX(${Math.max(index, 0) * 104}px)` }} />
            {textos.map((c) => (
              <Link key={c.id} to={`${base}/${c.id}`} className={`seg chr-seg ${c.id === selectedId ? 'chr-on' : ''}`} aria-label={`Texto ${c.nombre}`} aria-current={c.id === selectedId ? 'page' : undefined}>
                <span className="chr-hash">{c.bloqueado ? <Icon name="privado" size={13} /> : '#'}</span><span className="chr-name">{c.nombre}</span>
              </Link>
            ))}
          </div>
        )}
        {textos.length > 0 && voces.length > 0 && <span className="chr-sep" />}
        {voces.map((c) => (
          <Link key={c.id} to={`${base}/${c.id}`} className={`lg pr chr-voice ${c.id === selectedId ? 'chr-voice-on' : ''}`} aria-label={`Voz ${c.nombre}`} aria-current={c.id === selectedId ? 'page' : undefined}>
            <Icon name="canalVoz" size={16} stroke={2} /><span className="chr-voice-name">{c.nombre}</span>
            <VoiceCount idCanal={c.id} onCount={contar} />
            {cuentas[c.id] > 0 && <span className="chr-count">{cuentas[c.id]}</span>}
          </Link>
        ))}
      </div>
      {children && <span className="chr-tools">{children}</span>}
      {(bordes.sobra || siempreLista) && <span className="chr-menu-wrap">
        <button type="button" className={`lg pr ib chr-menu-btn ${menu ? 'is-open' : ''}`} aria-label="Todos los canales" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((v) => !v)}><Icon name="menu" size={18} stroke={2} /></button>
        <Menu open={menu} onClose={() => setMenu(false)} label="Todos los canales" className="chr-menu">
          {textos.length > 0 && <span className="lbl menu-lbl">Canales de texto</span>}
          {textos.map((c) => (
            <Link key={c.id} to={`${base}/${c.id}`} role="menuitem" className={`mi chr-mi ${c.id === selectedId ? 'is-on' : ''}`} onClick={() => setMenu(false)}>
              <span className="chr-mi-ic">{c.bloqueado ? <Icon name="privado" size={13} /> : '#'}</span><span className="chr-mi-name">{c.nombre}</span>
            </Link>
          ))}
          {voces.length > 0 && <span className="lbl menu-lbl">Canales de voz</span>}
          {voces.map((c) => (
            <Link key={c.id} to={`${base}/${c.id}`} role="menuitem" className={`mi chr-mi ${c.id === selectedId ? 'is-on' : ''}`} onClick={() => setMenu(false)}>
              <span className="chr-mi-ic"><Icon name="canalVoz" size={15} stroke={2} /></span><span className="chr-mi-name">{c.nombre}</span>
              <span className="chr-mi-meta">{!cuentas[c.id] ? 'vacío' : cuentas[c.id] === 1 ? '1 persona' : `${cuentas[c.id]} personas`}</span>
            </Link>
          ))}
        </Menu>
      </span>}
    </nav>
  );
}
