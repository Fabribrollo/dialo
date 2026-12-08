import MobileStepCaption from '../ui/MobileStepCaption.jsx';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext.jsx';
import { useCommunities } from '../../context/CommunitiesContext.jsx';
import * as service from '../../services/communitiesService.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import Notice from '../ui/Notice.jsx';
import CommunityTile from '../ui/CommunityTile.jsx';
import ImageCropper from '../ui/ImageCropper.jsx';
import '../ui/badge.css';
import '../channels/createChannelWizard.css';
import './createCommunityWizard.css';

const PREGUNTAS = [
  ['finalidad', '¿Para qué es?', [['ESTUDIO', 'Estudio', 'lapiz'], ['JUEGOS', 'Juegos', 'play'], ['AMIGOS', 'Amigos', 'amigos'], ['TRABAJO', 'Trabajo o proyecto', 'grilla'], ['HOBBY', 'Hobby', 'sol'], ['OTRO', 'Otro', 'mas']]],
  ['tamano', '¿Cuántos van a ser?', [['CHICA', '2 a 10', 'perfil'], ['MEDIANA', '10 a 50', 'amigos'], ['GRANDE', 'Más de 50', 'comunidades']]],
  ['modo', '¿Cómo van a hablar?', [['TEXTO', 'Más texto', 'canalTexto'], ['VOZ', 'Más voz', 'canalVoz'], ['MIXTO', 'Mitad y mitad', 'mensajes']]],
];
const NOMBRES_ETAPA = { preguntas: ['Preguntas', 'mensajes'], propuestas: ['Propuestas', 'ia'], armar: ['Canales y roles', 'canalTexto'], nombre: ['Nombre e imagen', 'lapiz'] };
const VARIANTES = { SIMPLE: 'Simple', EQUILIBRADA: 'Equilibrada', COMPLETA: 'Completa' };
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const NO_DISPONIBLE = 'Generación con IA no disponible';
const FRASES = ['Leyendo tus respuestas', 'Pensando los canales', 'Armando los roles', 'Eligiendo nombres'];
const VACIA = { nombre: '', tipo: 'PRIVADA', canales: [{ nombre: 'general', tipo: 'TEXTO', privado: false, permisosGlobales: ['ESCRIBIR'] }], roles: [] };
const permisosDe = (tipo, privado) => privado ? [] : tipo === 'TEXTO' ? ['ESCRIBIR'] : ['HABLAR'];
const clave = (texto) => texto.trim().normalize('NFKC').toLocaleLowerCase('es');

function diferencias(antes, despues) {
  const lista = [];
  for (const [campo, canal] of [['canales', true], ['roles', false]]) {
    const previos = new Set(antes[campo].map(x => clave(x.nombre))), nuevos = new Set(despues[campo].map(x => clave(x.nombre)));
    for (const x of despues[campo]) if (!previos.has(clave(x.nombre))) lista.push({ signo: '+', texto: x.nombre, canal, tipo: x.tipo });
    for (const x of antes[campo]) if (!nuevos.has(clave(x.nombre))) lista.push({ signo: '−', texto: x.nombre, canal, tipo: x.tipo });
  }
  if (antes.nombre !== despues.nombre) lista.push({ signo: '→', texto: despues.nombre });
  return lista;
}

function problemaDelBorrador(borrador) {
  if (!borrador.canales.length) return 'Dejá al menos un canal.';
  for (const [lista, nombre] of [[borrador.canales, 'canales'], [borrador.roles, 'roles']]) {
    const nombres = lista.map(item => item.nombre);
    if (nombres.some(n => !n.trim() || n !== n.trim() || n.length > 32)) return `Revisá los nombres de los ${nombre}.`;
    if (new Set(nombres.map(clave)).size !== nombres.length) return `Hay ${nombre} con el mismo nombre.`;
  }
  return '';
}

export default function CreateCommunityWizard() {
  const navigate = useNavigate();
  const { remember } = useCommunities();
  const [paso, setPaso] = useState('inicio');
  const [vuelve, setVuelve] = useState(false);
  const [conIA, setConIA] = useState(true);
  const [pregunta, setPregunta] = useState(0);
  const [respuestas, setRespuestas] = useState({ finalidad: '', tamano: '', modo: '' });
  const [otra, setOtra] = useState('');
  const [detalle, setDetalle] = useState('');
  const [propuestas, setPropuestas] = useState(null);
  const [elegida, setElegida] = useState(1);
  const [borrador, setBorrador] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [nuevos, setNuevos] = useState(new Set());
  const [pedido, setPedido] = useState('');
  const [charla, setCharla] = useState([]);
  const [frase, setFrase] = useState(0);
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('PRIVADA');
  const [imagen, setImagen] = useState(null);
  const [recorte, setRecorte] = useState(null);
  const [preview, setPreview] = useState('');
  const [pensando, setPensando] = useState(false);
  const [ajustando, setAjustando] = useState(false);
  const [fallo, setFallo] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [incierto, setIncierto] = useState(false);
  const [creada, setCreada] = useState(null);
  const [avisoImagen, setAvisoImagen] = useState('');
  const [arrastre, setArrastre] = useState(null);
  const [agarrado, setAgarrado] = useState(null);
  const alive = useRef(true), version = useRef(0), envio = useRef(null), enviando = useRef(false), fileInput = useRef(null), avance = useRef(null), origen = useRef(null);
  const dirty = !creada && paso !== 'inicio';
  const { markSaved, guard } = useUnsavedChanges(dirty, 'Comunidad', JSON.stringify([paso, respuestas, otra, detalle, borrador, nombre, tipo, imagen?.name]));

  useEffect(() => { alive.current = true; return () => { alive.current = false; version.current++; clearTimeout(avance.current); }; }, []);
  useEffect(() => {
    if (!pensando) return undefined;
    setFrase(0);
    const t = setInterval(() => setFrase(f => (f + 1) % FRASES.length), 1400);
    return () => clearInterval(t);
  }, [pensando]);
  useEffect(() => {
    if (!imagen) { setPreview(''); return undefined; }
    const url = URL.createObjectURL(imagen);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imagen]);

  function empezar(ia) {
    setConIA(ia); setError(''); setVuelve(false);
    if (ia) { setPregunta(0); setPaso('preguntas'); return; }
    origen.current = null;
    setBorrador(structuredClone(VACIA)); setHistorial([]); setNuevos(new Set()); setCharla([]); setPedido(''); setNombre(''); setPaso('armar');
  }

  function responder(campo, valor) {
    setVuelve(false);
    setRespuestas(r => ({ ...r, [campo]: valor }));
    if (valor === 'OTRO') return;
    clearTimeout(avance.current);
    avance.current = setTimeout(() => { if (alive.current) setPregunta(p => p + 1); }, 220);
  }

  async function proponer() {
    const actual = ++version.current;
    setPaso('propuestas'); setPensando(true); setFallo(null); setPropuestas(null); setElegida(1);
    const datos = { ...respuestas, tipo, ...(respuestas.finalidad === 'OTRO' ? { otraFinalidad: otra.trim() } : {}), ...(detalle.trim() ? { detalle: detalle.trim() } : {}) };
    try {
      const { propuestas: lista } = await service.suggestCommunity(datos);
      if (alive.current && actual === version.current) setPropuestas(lista);
    } catch (e) {
      if (alive.current && actual === version.current) setFallo(e);
    } finally {
      if (alive.current && actual === version.current) setPensando(false);
    }
  }

  function usarPropuesta() {
    setError('');
    if (origen.current?.lista === propuestas && origen.current.indice === elegida && borrador) return setPaso('armar');
    const { variante, ...elegido } = propuestas[elegida];
    origen.current = { lista: propuestas, indice: elegida };
    setBorrador(elegido); setHistorial([]); setNuevos(new Set()); setCharla([]); setPedido(''); setNombre(elegido.nombre); setPaso('armar');
  }

  function cambiar(siguiente) {
    setHistorial(h => [...h, borrador].slice(-20)); setBorrador(siguiente); setError('');
  }
  const editarCanal = (i, cambios) => cambiar({ ...borrador, canales: borrador.canales.map((c, j) => j === i ? { ...c, ...cambios } : c) });
  function moverCanal(i, delta) {
    const j = i + delta;
    if (j < 0 || j >= borrador.canales.length) return;
    const canales = [...borrador.canales];
    canales.splice(j, 0, canales.splice(i, 1)[0]);
    cambiar({ ...borrador, canales });
  }
  function empezarArrastre(i) {
    setHistorial(h => [...h, borrador].slice(-20)); setArrastre(i);
  }
  function sobreCanal(i) {
    if (arrastre === null || arrastre === i) return;
    const canales = [...borrador.canales];
    canales.splice(i, 0, canales.splice(arrastre, 1)[0]);
    setBorrador({ ...borrador, canales }); setArrastre(i);
  }
  function terminarArrastre() { setArrastre(null); setAgarrado(null); }

  async function pedirCambio(texto) {
    const limpio = texto.trim();
    if (limpio.length < 3 || ajustando) return;
    const actual = ++version.current;
    const id = actual;
    setAjustando(true); setError(''); setPedido('');
    setCharla(c => [...c, { id, pedido: limpio, pendiente: true }]);
    const responder = (datos) => setCharla(c => c.map(m => m.id === id ? { ...m, pendiente: false, ...datos } : m));
    try {
      const { propuesta, resumen } = await service.refineCommunity({ borrador: { ...borrador, nombre: nombre.trim() || borrador.nombre, tipo }, pedido: limpio });
      if (!alive.current || actual !== version.current) return;
      const cambios = diferencias(borrador, propuesta);
      setNuevos(new Set(cambios.filter(x => x.signo === '+' && x.canal).map(x => clave(x.texto))));
      if (propuesta.nombre !== borrador.nombre) setNombre(propuesta.nombre);
      responder({ resumen: resumen || (cambios.length ? 'Listo.' : 'No cambié nada.'), cambios });
      if (cambios.length) cambiar(propuesta);
    } catch (e) {
      if (alive.current && actual === version.current) responder({ error: e.message });
    } finally {
      if (alive.current && actual === version.current) setAjustando(false);
    }
  }

  function deshacer() {
    setCharla(c => { const i = c.findLastIndex(m => m.cambios?.length && !m.deshecho); return i < 0 ? c : c.map((m, j) => j === i ? { ...m, deshecho: true } : m); });
    setBorrador(historial.at(-1)); setHistorial(h => h.slice(0, -1)); setNuevos(new Set()); setError('');
  }

  function elegirImagen(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || file.size > 10 * 1024 * 1024) { setError('Elegí una imagen JPG, PNG o WebP de hasta 10 MB.'); return; }
    setError(''); setRecorte(file);
  }

  async function crear() {
    const limpio = nombre.trim();
    if (limpio.length < 2 || limpio.length > 64) { setError('Usá entre 2 y 64 caracteres.'); return; }
    if (enviando.current) return;
    enviando.current = true; setBusy(true); setError('');
    let comunidad = null;
    try {
      envio.current ??= { clave: crypto.randomUUID(), borrador: { ...borrador, nombre: limpio, tipo } };
      ({ comunidad } = await service.confirmCommunityDraft(envio.current));
      setIncierto(false); remember(comunidad);
      if (imagen) {
        try {
          const subida = await service.uploadCommunityImage(comunidad.id, imagen);
          comunidad = subida.comunidad; remember(comunidad);
        } catch (e) {
          if (alive.current) setAvisoImagen(e.code === 'IMAGE_BLOCKED' ? 'La imagen no pasó la revisión. Podés subir otra desde la configuración.' : 'No se pudo subir la imagen. Podés subirla desde la configuración.');
        }
      }
      if (alive.current) { markSaved(); setCreada(comunidad); setPaso('listo'); }
    } catch (e) {
      if (!alive.current) return;
      if (e.status >= 400 && e.status < 500 && !['CREATION_KEY_CONFLICT', 'CREATION_UNAVAILABLE'].includes(e.code)) envio.current = null;
      else setIncierto(true);
      setError(e.message);
    } finally {
      enviando.current = false;
      if (alive.current) setBusy(false);
    }
  }

  function seguirDeArmar() {
    const problema = problemaDelBorrador(borrador);
    if (problema) return setError(problema);
    setError(''); setPaso('nombre');
  }

  function siguiente() {
    setVuelve(false);
    if (paso === 'preguntas') {
      if (!actual) return proponer();
      if (actual[0] === 'finalidad' && respuestas.finalidad === 'OTRO' && otra.trim().length < 3) return undefined;
      return respuestas[actual[0]] ? setPregunta(pregunta + 1) : undefined;
    }
    if (paso === 'propuestas') return usarPropuesta();
    if (paso === 'armar') return seguirDeArmar();
    if (paso === 'nombre') return crear();
    return undefined;
  }

  function atras() {
    setError(''); setVuelve(true);
    if (paso === 'preguntas') return pregunta > 0 ? setPregunta(pregunta - 1) : setPaso('inicio');
    if (paso === 'propuestas') { version.current++; setPensando(false); return setPaso('preguntas'); }
    if (paso === 'armar') return setPaso(conIA ? 'propuestas' : 'inicio');
    if (paso === 'nombre') return setPaso('armar');
    return undefined;
  }

  const actual = PREGUNTAS[pregunta];
  const etiqueta = paso === 'preguntas' ? (actual ? 'Siguiente' : 'Proponer con IA') : paso === 'propuestas' ? 'Usar esta' : paso === 'armar' ? 'Seguir' : incierto ? 'Reintentar creación' : 'Crear comunidad';
  const listo = paso === 'preguntas' ? (!actual || (respuestas[actual[0]] && !(actual[0] === 'finalidad' && respuestas.finalidad === 'OTRO' && otra.trim().length < 3)))
    : paso === 'propuestas' ? Boolean(propuestas) && !pensando : paso === 'armar' ? !ajustando : true;
  const etapas = conIA ? ['preguntas', 'propuestas', 'armar', 'nombre'] : ['armar', 'nombre'];
  const etapa = paso === 'listo' ? etapas.length : Math.max(0, etapas.indexOf(paso));
  const parcial = paso === 'preguntas' ? pregunta / (PREGUNTAS.length + 1) : 0;
  const noDisponible = fallo?.message === NO_DISPONIBLE;

  return (
    <div className="ccm">
      {paso !== 'inicio' && paso !== 'listo' && <ol className="ccm-pasos" aria-label="Pasos" style={{ '--n': etapas.length }}>
        {etapas.map((e, i) => {
          const estado = i < etapa ? 'hecho' : i === etapa ? 'actual' : '';
          const lleno = i < etapa ? 1 : i === etapa ? Math.max(0.12, parcial) : 0;
          return <li key={e} className={estado} aria-current={i === etapa ? 'step' : undefined}
            aria-label={'Paso ' + (i + 1) + ' de ' + etapas.length + ': ' + NOMBRES_ETAPA[e][0]}>
            <span className="ccm-paso-barra" aria-hidden="true"><span style={{ transform: `scaleX(${lleno})` }} /></span>
            <span className="ccm-paso-t">
              <span className="ccm-paso-ic" aria-hidden="true"><Icon name={i < etapa ? 'check' : NOMBRES_ETAPA[e][1]} size={13} stroke={2.4} /></span>
              <span className="ccm-paso-n">Paso {i + 1}</span>
              <b>{NOMBRES_ETAPA[e][0]}</b>
            </span>
          </li>;
        })}
      </ol>}
      {paso !== 'inicio' && paso !== 'listo' && (
        <MobileStepCaption current={etapa + 1} total={etapas.length} label={NOMBRES_ETAPA[paso][0]} />
      )}

      {paso === 'inicio' && <section className="ccm-screen ccm-start ccw-rise">
        <div className="ccm-choices">
          <button type="button" className="ccm-choice ccm-choice-ai" onClick={() => empezar(true)}>
            <span className="ccw-orb" />
            <span className="ccm-choice-t">Con IA</span>
            <span className="li-sub">Respondés tres preguntas y elegís entre tres propuestas.</span>
            <span className="ccm-choice-go"><Icon name="flecha" size={18} stroke={2.2} /></span>
          </button>
          <button type="button" className="ccm-choice" onClick={() => empezar(false)}>
            <span className="ccw-tile-ic"><Icon name="lapiz" size={22} stroke={2} /></span>
            <span className="ccm-choice-t">La armo yo</span>
            <span className="li-sub">Arrancás con un canal general y sumás lo que quieras.</span>
            <span className="ccm-choice-go"><Icon name="flecha" size={18} stroke={2.2} /></span>
          </button>
        </div>
      </section>}

      {paso === 'preguntas' && <section className={`ccm-screen ccm-entra${vuelve ? ' atras' : ''}`} key={pregunta}>
        <span className="ccm-count">{Math.min(pregunta + 1, PREGUNTAS.length + 1)} de {PREGUNTAS.length + 1}</span>
        {actual ? <>
          <h2 className="dsp ccm-h">{actual[1]}</h2>
          <div className="ccm-opts" role="radiogroup" aria-label={actual[1]}>
            {actual[2].map(([valor, texto, icono]) => (
              <button key={valor} type="button" role="radio" aria-checked={respuestas[actual[0]] === valor} className={`ccm-opt ${respuestas[actual[0]] === valor ? 'ccm-opt-on' : ''}`} onClick={() => responder(actual[0], valor)}>
                <span className="ccm-opt-ic"><Icon name={icono} size={22} stroke={2} /></span>{texto}
              </button>
            ))}
          </div>
          {actual[0] === 'finalidad' && respuestas.finalidad === 'OTRO' && <form className="ccm-other ccw-rise" onSubmit={e => { e.preventDefault(); siguiente(); }}>
            <div className="ccw-aiw ccm-line">
              <input aria-label="Para qué es" placeholder="Ej. una banda de rock" value={otra} maxLength={60} autoFocus onChange={e => setOtra(e.target.value)} />
            </div>
          </form>}
        </> : <>
          <h2 className="dsp ccm-h">¿Algo más?</h2>
          <div className="ccw-aiw ccm-more">
            <textarea aria-label="Algo más" placeholder="Ej. somos de Ingeniería y cursamos Análisis 2" value={detalle} maxLength={300} autoFocus onChange={e => setDetalle(e.target.value)} />
          </div>
        </>}
      </section>}

      {paso === 'propuestas' && <section className={`ccm-screen ccm-wide ccm-entra${vuelve ? ' atras' : ''}`}>
        {!pensando && <h2 className="dsp ccm-h">{fallo ? 'Algo falló' : 'Elegí una'}</h2>}
        {pensando && <div className="ccm-brew" role="status" aria-label="Armando tu comunidad">
          <span className="ccm-brew-orb"><span className="ccw-orb ccm-orb-hero" /></span>
          <span className="dsp ccm-brew-t">Armando tu comunidad</span>
          <span className="ccm-brew-s" key={frase}>{FRASES[frase]}…</span>
        </div>}
        {fallo && <div className="ccw-card">
          <span className="ccw-card-ic"><Icon name="ia" size={24} stroke={1.8} /></span>
          <span className="ccw-card-t">{noDisponible || fallo.status === 429 ? fallo.message : 'No encontré una buena propuesta'}</span>
          <span className="ccm-card-actions">
            {!noDisponible && fallo.status !== 429 && <Button size="sm" variant="secundario" onClick={proponer}>Reintentar</Button>}
            <button type="button" className="lnk lnk-secundario" onClick={() => empezar(false)}>Armarla a mano</button>
          </span>
        </div>}
        {propuestas && <div className="ccm-props" role="radiogroup" aria-label="Propuestas">
          {propuestas.map((p, i) => (
            <button key={p.variante} type="button" role="radio" aria-checked={elegida === i} className={`ccm-prop ccm-prop-in ${elegida === i ? 'ccm-prop-on' : ''}`} style={{ '--i': i }} onClick={() => setElegida(i)}>
              <span className="ccm-prop-top">
                <CommunityTile nombre={p.nombre} size={40} />
                <span className="ccm-prop-name"><b>{p.nombre}</b><small>{VARIANTES[p.variante]}</small></span>
                {elegida === i && <span className="ccw-orb ccm-prop-check" />}
              </span>
              <span className="ccm-mini">
                {p.canales.slice(0, 5).map(c => <span key={c.nombre} className="ccm-mini-row"><Icon name={c.tipo === 'VOZ' ? 'canalVoz' : 'canalTexto'} size={14} stroke={2} />{c.nombre}{c.privado && <Icon name="privado" size={12} stroke={2} />}</span>)}
                {p.canales.length > 5 && <span className="ccm-mini-more">y {p.canales.length - 5} más</span>}
              </span>
              <span className="ccm-prop-foot">{p.canales.length} {p.canales.length === 1 ? 'canal' : 'canales'} · {p.roles.length} {p.roles.length === 1 ? 'rol' : 'roles'}</span>
            </button>
          ))}
        </div>}
      </section>}

      {paso === 'armar' && borrador && <section className={`ccm-screen ccm-wide ccm-entra${vuelve ? ' atras' : ''}`}>
        <div className="ccm-head">
          <h2 className="dsp ccm-h">Canales y roles</h2>
          {conIA && <span className="bdg bdg-acento"><Icon name="ia" size={14} stroke={2} />Propuesto por IA</span>}
        </div>
        <div className={`ccm-build ${conIA ? '' : 'ccm-build-solo'}`}>
          <div className="ccm-struct">
            <section className="ccm-block" aria-label="Canales" aria-busy={ajustando}>
              <span className="ccw-group-title">Canales</span>
              {borrador.canales.map((c, i) => (
                <div key={i} className={`ccm-row ${nuevos.has(clave(c.nombre)) ? 'ccm-new' : ''} ${arrastre === i ? 'ccm-drag' : ''}`}
                  draggable={agarrado === i} onDragStart={e => { e.dataTransfer?.setData('text/plain', String(i)); empezarArrastre(i); }}
                  onDragEnter={() => sobreCanal(i)} onDragOver={e => e.preventDefault()} onDrop={e => e.preventDefault()} onDragEnd={terminarArrastre}>
                  <button type="button" className="ccm-grip" aria-label={`Mover canal ${i + 1}. Usá las flechas`}
                    onPointerDown={() => setAgarrado(i)} onPointerUp={() => arrastre === null && setAgarrado(null)}
                    onKeyDown={e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); moverCanal(i, e.key === 'ArrowUp' ? -1 : 1); } }}>
                    <Icon name="grip" size={16} stroke={2} />
                  </button>
                  <button type="button" className="ccm-ic" aria-label={c.tipo === 'VOZ' ? `Pasar ${c.nombre || `canal ${i + 1}`} a texto` : `Pasar ${c.nombre || `canal ${i + 1}`} a voz`}
                    onClick={() => { const t = c.tipo === 'VOZ' ? 'TEXTO' : 'VOZ'; editarCanal(i, { tipo: t, permisosGlobales: permisosDe(t, c.privado) }); }}>
                    <Icon name={c.tipo === 'VOZ' ? 'canalVoz' : 'canalTexto'} size={17} stroke={2} />
                  </button>
                  <input className="ccm-name" aria-label={`Nombre del canal ${i + 1}`} placeholder="nombre del canal" value={c.nombre} maxLength={32} onChange={e => editarCanal(i, { nombre: e.target.value })} />
                  <button type="button" className={`ccm-ic ${c.privado ? 'ccm-ic-on' : ''}`} aria-pressed={c.privado} aria-label={`Privado: canal ${i + 1}`}
                    onClick={() => editarCanal(i, { privado: !c.privado, permisosGlobales: permisosDe(c.tipo, !c.privado) })}>
                    <Icon name={c.privado ? 'privado' : 'publica'} size={16} stroke={2} />
                  </button>
                  <button type="button" className="ccm-ic ccm-del" aria-label={`Quitar canal ${i + 1}`} disabled={borrador.canales.length === 1}
                    onClick={() => cambiar({ ...borrador, canales: borrador.canales.filter((_, j) => j !== i) })}>
                    <Icon name="cerrar" size={15} stroke={2.2} />
                  </button>
                </div>
              ))}
              <button type="button" className="lnk lnk-secundario ccm-add" disabled={borrador.canales.length >= 20}
                onClick={() => cambiar({ ...borrador, canales: [...borrador.canales, { nombre: '', tipo: 'TEXTO', privado: false, permisosGlobales: ['ESCRIBIR'] }] })}>
                <Icon name="mas" size={15} stroke={2.2} />Agregar canal
              </button>
            </section>
            <section className="ccm-block" aria-label="Roles">
              <span className="ccw-group-title">Roles</span>
              <div className="ccm-chips">
                {borrador.roles.map((r, i) => (
                  <span key={i} className="ccm-chip">
                    <input aria-label={`Nombre del rol ${i + 1}`} value={r.nombre} maxLength={32} size={Math.max(3, r.nombre.length || 6)}
                      onChange={e => cambiar({ ...borrador, roles: borrador.roles.map((x, j) => j === i ? { ...x, nombre: e.target.value } : x) })} />
                    <button type="button" aria-label={`Quitar rol ${i + 1}`} onClick={() => cambiar({ ...borrador, roles: borrador.roles.filter((_, j) => j !== i) })}><Icon name="cerrar" size={13} stroke={2.4} /></button>
                  </span>
                ))}
                {borrador.roles.length < 10 && <button type="button" className="ccm-chip ccm-chip-add" onClick={() => cambiar({ ...borrador, roles: [...borrador.roles, { nombre: '', permisos: [] }] })}>
                  <Icon name="mas" size={13} stroke={2.4} />Rol
                </button>}
              </div>
            </section>
          </div>
          {conIA && <aside className="ccm-aside" aria-label="Pedile cambios a la IA">
            <span className="ccm-aside-head"><span className="ccw-orb ccm-orb-sm" /><span className="ccm-aside-t">Pedile cambios</span>
              <button type="button" className="lnk lnk-secundario ccm-undo" disabled={!historial.length || ajustando} onClick={deshacer}>Deshacer</button>
            </span>
            <ol className="ccm-chat" aria-live="polite">
              {!charla.length && <li className="ccm-chat-empty"><span className="ccw-orb ccm-orb-sm" />Ej. sumá un canal para memes</li>}
              {charla.map(m => <li key={m.id} className={m.deshecho ? 'ccm-undone' : ''}>
                <span className="ccm-me">{m.pedido}</span>
                <span className="ccm-ai-row">
                  <span className={`ccw-orb ccm-orb-xs ${m.pendiente ? 'ccm-pulse' : ''}`} />
                  <span className="ccm-ai">
                    {m.pendiente ? <span className="ccm-ai-wait">Ajustando…</span>
                      : m.error ? <span className="ccm-ai-err">{m.error}</span>
                      : <>
                        <span>{m.resumen}</span>
                        {m.cambios.length > 0 && <span className="ccm-diff">{m.cambios.map((x, k) => <span key={k} className={`ccm-diff-i ${x.signo === '−' ? 'ccm-diff-out' : ''}`}>
                          {x.signo} {x.canal ? <Icon name={x.tipo === 'VOZ' ? 'canalVoz' : 'canalTexto'} size={12} stroke={2.2} /> : null}{x.texto}
                        </span>)}</span>}
                        {m.deshecho && <span className="ccm-undone-t">Deshecho</span>}
                      </>}
                  </span>
                </span>
              </li>)}
            </ol>
            <form className="ccm-compose" onSubmit={e => { e.preventDefault(); pedirCambio(pedido); }}>
              <input aria-label="Pedile un cambio" placeholder="Escribí un cambio" value={pedido} maxLength={300} onChange={e => setPedido(e.target.value)} disabled={ajustando} />
              <button type="submit" className="ccm-send" aria-label="Pedir" disabled={pedido.trim().length < 3 || ajustando}><Icon name="enviar" size={17} stroke={2.2} /></button>
            </form>
          </aside>}
        </div>
        {error && <Notice tone="error" title={error} />}
      </section>}

      {paso === 'nombre' && <section className={`ccm-screen ccm-entra${vuelve ? ' atras' : ''}`}>
        <h2 className="dsp ccm-h">Ponele nombre</h2>
        <div className="ccm-identity">
          <button type="button" className="ccm-avatar" aria-label={imagen ? 'Cambiar imagen' : 'Subir imagen'} disabled={busy || incierto} onClick={() => fileInput.current.click()}>
            <CommunityTile nombre={nombre || '?'} imagen={preview} size={96} />
            <span className="ccm-avatar-ic"><Icon name="subir" size={15} stroke={2.2} /></span>
          </button>
          <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Elegir imagen" onChange={elegirImagen} />
          {recorte && <ImageCropper file={recorte} aspect={1} ancho={512} titulo="Ajustar imagen de la comunidad"
            onCancel={() => setRecorte(null)} onConfirm={(f) => { setImagen(f); setRecorte(null); }} />}
          <div className="ccm-identity-fields">
            <span className="inp ccm-title-inp">
              <input aria-label="Nombre" placeholder="Nombre de la comunidad" value={nombre} maxLength={64} onChange={e => setNombre(e.target.value)} disabled={busy || incierto} />
              <span className="cf-count">{nombre.trim().length} / 64</span>
            </span>
            <div className="ccw-pills" role="radiogroup" aria-label="Privacidad">
              {[['PRIVADA', 'Privada', 'privado'], ['PUBLICA', 'Pública', 'publica']].map(([valor, texto, icono]) => (
                <button key={valor} type="button" role="radio" aria-checked={tipo === valor} disabled={busy || incierto} className={`ccw-pill ccm-pill-ic ${tipo === valor ? 'ccw-pill-on' : ''}`} onClick={() => setTipo(valor)}>
                  <Icon name={icono} size={14} stroke={2} />{texto}
                </button>
              ))}
            </div>
            {imagen && <button type="button" className="lnk lnk-secundario" disabled={busy || incierto} onClick={() => setImagen(null)}>Quitar imagen</button>}
          </div>
        </div>
        {error && <Notice tone="error" title={error} />}
      </section>}

      {paso === 'listo' && creada && <section className="ccm-screen ccm-done ccw-rise">
        <span className="ccw-orb ccw-orb-lg"><Icon name="check" size={40} stroke={2.6} /></span>
        <h2 className="dsp ccm-h">Listo, {creada.nombre} ya existe</h2>
        {avisoImagen && <span className="li-sub">{avisoImagen}</span>}
        <Button onClick={() => navigate(`/comunidades/${creada.id}`, { replace: true })}>Ir a la comunidad</Button>
      </section>}

      {paso !== 'inicio' && paso !== 'listo' && <div className="ccm-foot">
        <button type="button" className="lnk lnk-secundario" disabled={busy} onClick={() => guard(() => navigate('/comunidades'))}>Cancelar</button>
        <span className="chf-spacer" />
        <Button variant="secundario" disabled={busy || incierto || ajustando} onClick={atras}>Atrás</Button>
        <Button loading={busy} disabled={!listo} onClick={siguiente}>{paso === 'preguntas' && !actual && <span className="ccw-orb ccm-orb-xs" />}{etiqueta}</Button>
      </div>}
    </div>
  );
}
