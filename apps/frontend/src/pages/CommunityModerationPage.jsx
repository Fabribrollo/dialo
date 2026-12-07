import ContentReviewInbox from '../components/communities/ContentReviewInbox.jsx';
import { SkeletonRows } from '../components/ui/Skeleton.jsx';
import AdministrationLog from '../components/communities/AdministrationLog.jsx';
import {useUnsavedChanges} from '../context/UnsavedChangesContext.jsx';
import { hasCommunityPermission } from '../utils/permissionCatalog.js';
import BlockedMessages from '../components/communities/BlockedMessages.jsx';
import MeetingSettings from '../components/communities/MeetingSettings.jsx';
import { useEffect, useRef, useState } from 'react';
import { api } from '../services/api.js';
import { useParams, useSearchParams } from 'react-router';
import { useCommunityDetail } from '../components/communities/CommunityLayout.jsx';
import { moderationSections } from '../components/communities/CommunityNav.jsx';
import Icon from '../components/ui/Icon.jsx';
import Notice from '../components/ui/Notice.jsx';
import '../styles/members.css';
import '../styles/moderation.css';
import { useCommunityModeration } from '../hooks/useCommunityModeration.js';
import SaveBar from '../components/ui/SaveBar.jsx';
import { previewRuleQuestion } from '../services/communityModerationService.js';
const MAX_REGLAS = 10;
const MAX_LARGO = 100;
const SUGERIDAS = ['acoso', 'spam', 'política', 'spoilers', 'insultos', 'datos personales', 'links a otros sitios'];
const preguntasDe = (moderacion) => Object.fromEntries(Object.entries(moderacion.preguntas ?? {}).map(([regla, texto]) => [regla, { texto }]));
function ModerationForm({ id, moderacion, onSave }) {
  const [activa, setActiva] = useState(moderacion.activa);
  const [reglas, setReglas] = useState(moderacion.reglas);
  const [guardada, setGuardada] = useState(moderacion);
  const [ia, setIa] = useState(() => preguntasDe(moderacion));
  const [nueva, setNueva] = useState('');
  const campo = useRef(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [ok, setOk] = useState(false), [saveError, setSaveError] = useState('');
  const cambiadas = reglas.filter((r) => ia[r]?.enviar);
  const dirty = activa !== guardada.activa || reglas.join('\n') !== guardada.reglas.join('\n') || cambiadas.length > 0;
  const {markSaved}=useUnsavedChanges(dirty,'Moderación',JSON.stringify([activa,reglas,cambiadas.map((r) => ia[r].texto)]));
  const bajas = reglas.map((r) => r.toLowerCase());
  const sugeridas = SUGERIDAS.filter((g) => !bajas.includes(g)).slice(0, 6);

  async function pedir(regla, otra = false) {
    setIa((actual) => ({ ...actual, [regla]: { ...actual[regla], cargando: true, error: '' } }));
    try {
      const { pregunta, generada } = await previewRuleQuestion(id, regla, otra);
      setIa((actual) => actual[regla]?.cargando ? { ...actual, [regla]: { texto: pregunta, enviar: generada || actual[regla].enviar } } : actual);
    } catch (e) {
      setIa((actual) => actual[regla]?.cargando ? { ...actual, [regla]: { ...actual[regla], cargando: false, error: e.message } } : actual);
    }
  }
  function add(texto = nueva) {
    const regla = texto.trim();
    if (!regla) return;
    if (regla.length > MAX_LARGO) { setError(`Cada regla puede tener hasta ${MAX_LARGO} caracteres.`); return; }
    if (bajas.includes(regla.toLowerCase())) { setError('Esa regla ya está en la lista.'); return; }
    setReglas([...reglas, regla]);
    if (texto === nueva) setNueva('');
    setError(''); setOk(false);
    if (!ia[regla]?.texto) pedir(regla);
  }
  function remove(regla) {
    setReglas(reglas.filter((r) => r !== regla));
    setOk(false);
  }
  async function save() {
    setBusy(true); setSaveError(''); setOk(false);
    try {
      const saved = await onSave({ activa, reglas: reglas.map((r) => ia[r]?.enviar ? { descripcion: r, pregunta: ia[r].texto } : r) });
      setActiva(saved.activa); setReglas(saved.reglas); setGuardada(saved); setIa(preguntasDe(saved));
      markSaved();setOk(true);
    } catch (e) {
      setSaveError(e.message);
    } finally { setBusy(false); }
  }

  return <div className="md">
    <section className="set-card md-card">
      <div className="md-switch-row">
        <span className={`set-icon ${activa ? 'on' : ''}`}><Icon name="moderacion" size={22} stroke={2} /></span>
        <header className="set-head"><h2 id="mod-ia">Moderar mensajes con IA</h2></header>
        <button type="button" className={`md-sw ${activa ? 'md-sw-on' : ''}`} role="switch" aria-checked={activa} aria-labelledby="mod-ia" disabled={busy}
          onClick={() => { setActiva(!activa); setOk(false); }}><span /></button>
      </div>
      <div className={`mod-section md-rules ${activa ? '' : 'md-off'}`}>
        <div className="md-rules-head"><h3 id="temas-prohibidos">Temas prohibidos</h3></div>
        <div className="md-new">
          <div className={`inp md-field ${error ? 'inp-error' : ''}`} onClick={(e) => { if (e.target === e.currentTarget) campo.current?.focus(); }}>
            <input ref={campo} id="nueva-regla" type="text" aria-label="Nueva regla" aria-describedby="temas-prohibidos" maxLength={MAX_LARGO} placeholder={reglas.length < MAX_REGLAS ? 'Escribí un tema' : `Llegaste al máximo de ${MAX_REGLAS} reglas`} value={nueva} disabled={busy || reglas.length >= MAX_REGLAS}
              onChange={(e) => { setNueva(e.target.value); setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} />
            <span className="md-len md-count">{reglas.length} de {MAX_REGLAS}</span>
          </div>
          {error && <span className="fld-error" role="alert"><Icon name="error" size={15} stroke={2} />{error}</span>}
        </div>
        {reglas.length > 0 && <ul className={`md-ia-list md-ai ${reglas.some((r) => ia[r]?.cargando) ? 'md-ai-on' : ''}`} aria-labelledby="temas-prohibidos" aria-live="polite">
          {reglas.map((regla) => { const dato = ia[regla]; return <li key={regla} className="md-ia-row">
            <strong>{regla}</strong>
            <span className={`md-ia-q ${dato?.cargando ? 'md-ia-wait' : ''}`}>{dato?.cargando ? 'Pensando…' : dato?.texto ?? `¿El mensaje contiene ${regla}?`}
              {dato?.error && <span className="fld-error" role="alert"><Icon name="error" size={15} stroke={2} />{dato.error}</span>}</span>
            <span className="md-ia-acts">
              <button type="button" className="pr md-ia-again" disabled={busy || dato?.cargando} onClick={() => pedir(regla, true)} aria-label={`Regenerar ${regla}`} title="Regenerar"><Icon name="ia" size={16} stroke={2} /></button>
              <button type="button" className="pr md-ia-del" onClick={() => remove(regla)} aria-label={`Quitar ${regla}`}>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              </button>
            </span>
          </li>; })}
        </ul>}
        {reglas.length < MAX_REGLAS && sugeridas.length > 0 && <div className="md-sug-wrap"><span className="li-sub">Sugeridas</span><div className="md-list">
          {sugeridas.map((g) => <button key={g} type="button" className="md-sug pr" onClick={() => add(g)}><Icon name="mas" size={14} stroke={2.4} />{g}</button>)}
        </div></div>}
      </div>
    </section>
    {saveError && <Notice tone="error" title={saveError} />}
    <SaveBar dirty={dirty} busy={busy} onSave={save} onDiscard={() => { setActiva(guardada.activa); setReglas(guardada.reglas); setIa(preguntasDe(guardada)); setError(''); }} />
    {!dirty && ok && <Notice tone="exito" title="Moderación guardada"/>}
  </div>;
}
function ModerationSettings({ detail }) {
  const { id, miRol } = detail.comunidad;
  const allowed = hasCommunityPermission(detail.comunidad,'GESTIONAR_MODERACION');
  const config = useCommunityModeration(id, allowed);
  async function save(datos) {
    try {
      return await config.save(datos);
    } catch (error) {
      if ([401, 403, 404].includes(error.status)) detail.reload();
      throw error;
    }
  }
  return !allowed ? <Notice tone="conflicto" title="Necesitás el permiso Configurar moderación." />
    : config.loading ? <SkeletonRows rows={3} avatar={0} action label="Cargando moderación…" />
      : config.error ? <Notice tone="error" title={config.error.message} actionLabel="Reintentar" onAction={config.reload} />
        : <ModerationForm id={id} moderacion={config.moderacion} onSave={save} />;
}
export default function CommunityModerationPage() {
  const { id: param } = useParams();
  const id = /^\d+$/.test(param ?? '') ? Number(param) : NaN;
  const detail = useCommunityDetail();
  const modera = hasCommunityPermission(detail.comunidad, 'GESTIONAR_MODERACION');
  const opciones = moderationSections(detail.comunidad);
  const [search, setSearch] = useSearchParams();
  const pedida = search.get('seccion');
  const valida = opciones.some((o) => o.value === pedida);
  const [pendientes, setPendientes] = useState(modera ? undefined : 0);
  useEffect(() => {
    if (!modera) { setPendientes(0); return; }
    let vivo = true;
    setPendientes(undefined);
    api.get(`/communities/${id}/review/cases?estado=PENDIENTE`).then((r) => { if (vivo) setPendientes(r.items.length); }).catch(() => { if (vivo) setPendientes(0); });
    return () => { vivo = false; };
  }, [id, modera]);
  const cargando = modera && pendientes === undefined && !valida;
  const actual = valida ? pedida : modera ? (pendientes > 0 ? 'pendientes' : 'reglas') : 'registro';
  useEffect(() => {
    if (opciones.length && !valida && !cargando) setSearch({ seccion: actual }, { replace: true });
  }, [opciones.length, valida, cargando, actual, setSearch]);
  if (!opciones.length) return <ModerationSettings detail={detail} />;
  return <div className="mod-stack">
    {cargando ? <SkeletonRows rows={3} avatar={0} label="Cargando moderación…" />
      : actual === 'pendientes' ? <ContentReviewInbox key={`review-${id}`} id={id} onCount={setPendientes} />
      : actual === 'bloqueados' ? <BlockedMessages key={`blocked-${id}`} id={id} />
      : actual === 'reglas' ? <ModerationSettings key={`settings-${id}`} detail={detail} />
      : actual === 'reuniones' ? <MeetingSettings key={`meetings-${id}`} id={id} />
      : <AdministrationLog key={`log-${id}`} id={id} />}
  </div>;
}
