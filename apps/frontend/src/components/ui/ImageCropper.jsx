import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import Dialog from './Dialog.jsx';
import Notice from './Notice.jsx';
import './imageCropper.css';

const ZOOM_MAX = 4;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Recorta en el navegador: se arrastra para elegir la parte y se acerca con la barra o la rueda.
export default function ImageCropper({ file, aspect = 1, redondo = false, ancho = 512, titulo = 'Recortar imagen', onCancel, onConfirm }) {
  const marco = useRef(null), img = useRef(null), arrastre = useRef(null);
  const [url, setUrl] = useState('');
  const [natural, setNatural] = useState(null);
  const [caja, setCaja] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useLayoutEffect(() => {
    const medir = () => { const w = marco.current?.clientWidth ?? 0; setCaja({ w, h: w / aspect }); };
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [aspect, natural]);

  const base = natural && caja.w ? Math.max(caja.w / natural.w, caja.h / natural.h) : 1;
  const escala = base * zoom;
  const limitar = (p, e = escala) => natural ? {
    x: clamp(p.x, caja.w - natural.w * e, 0),
    y: clamp(p.y, caja.h - natural.h * e, 0),
  } : p;

  // Al cargar, la imagen arranca centrada y cubriendo todo el marco.
  useEffect(() => {
    if (!natural || !caja.w) return;
    const e = Math.max(caja.w / natural.w, caja.h / natural.h);
    setZoom(1);
    setPos({ x: (caja.w - natural.w * e) / 2, y: (caja.h - natural.h * e) / 2 });
  }, [natural, caja.w, caja.h]);

  // El zoom se hace sobre el centro del marco para no perder lo que se esta mirando.
  function acercar(nuevo) {
    const z = clamp(nuevo, 1, ZOOM_MAX), e = base * z;
    const cx = (caja.w / 2 - pos.x) / escala, cy = (caja.h / 2 - pos.y) / escala;
    setZoom(z);
    setPos(limitar({ x: caja.w / 2 - cx * e, y: caja.h / 2 - cy * e }, e));
  }

  function bajar(e) {
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastre.current = { x: e.clientX, y: e.clientY, pos };
  }
  function mover(e) {
    const a = arrastre.current;
    if (a) setPos(limitar({ x: a.pos.x + e.clientX - a.x, y: a.pos.y + e.clientY - a.y }));
  }
  function teclas(e) {
    const paso = e.shiftKey ? 40 : 10;
    const d = { ArrowLeft: [paso, 0], ArrowRight: [-paso, 0], ArrowUp: [0, paso], ArrowDown: [0, -paso] }[e.key];
    if (d) { e.preventDefault(); setPos(limitar({ x: pos.x + d[0], y: pos.y + d[1] })); }
    if (e.key === '+' || e.key === '=') acercar(zoom + .1);
    if (e.key === '-') acercar(zoom - .1);
  }

  async function confirmar() {
    if (!natural) return;
    setBusy(true); setError('');
    try {
      const canvas = document.createElement('canvas');
      canvas.width = Math.min(ancho, Math.round(caja.w / escala));
      canvas.height = Math.round(canvas.width / aspect);
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img.current, Math.abs(pos.x) / escala, Math.abs(pos.y) / escala, caja.w / escala, caja.h / escala, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', .9));
      if (!blob) throw new Error('No se pudo recortar la imagen.');
      const nombre = (file.name || 'imagen').replace(/\.[^.]+$/, '') + '.jpg';
      await onConfirm(new File([blob], nombre, { type: 'image/jpeg' }));
    } catch (e) {
      setError(e.message || 'No se pudo recortar la imagen.');
      setBusy(false);
    }
  }

  return <Dialog open onClose={busy ? undefined : onCancel} label={titulo} className="dlg-confirm crop-dialog">
    <h3>{titulo}</h3>
    <div ref={marco} className={`crop-frame ${redondo ? 'is-round' : ''}`} style={{ aspectRatio: aspect }}
      tabIndex={0} role="application" aria-label="Arrastrá la imagen o usá las flechas para elegir qué parte se ve"
      onPointerDown={bajar} onPointerMove={mover} onPointerUp={() => { arrastre.current = null; }} onPointerCancel={() => { arrastre.current = null; }}
      onWheel={(e) => acercar(zoom - e.deltaY / 500)} onKeyDown={teclas}>
      {url && <img ref={img} src={url} alt="" draggable={false}
        onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
        onError={() => setError('No se pudo abrir la imagen.')}
        style={natural ? { width: natural.w * escala, height: natural.h * escala, transform: `translate(${pos.x}px, ${pos.y}px)` } : { opacity: 0 }} />}
      {redondo && <span className="crop-round" aria-hidden="true" />}
    </div>
    <label className="crop-zoom">
      <span>Zoom</span>
      <input type="range" min={1} max={ZOOM_MAX} step={.01} value={zoom} disabled={!natural} onChange={(e) => acercar(Number(e.target.value))} />
    </label>
    {error && <Notice tone="error" title={error} />}
    <div className="dlg-actions">
      <Button variant="secundario" size="sm" disabled={busy} onClick={onCancel}>Cancelar</Button>
      <Button size="sm" loading={busy} disabled={!natural} onClick={confirmar}>{busy ? 'Guardando…' : 'Usar imagen'}</Button>
    </div>
  </Dialog>;
}
