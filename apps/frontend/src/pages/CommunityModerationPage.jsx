import ContentReviewInbox from '../components/communities/ContentReviewInbox.jsx';
import { SkeletonRows } from '../components/ui/Skeleton.jsx';
import AdministrationLog from '../components/communities/AdministrationLog.jsx';
import {useUnsavedChanges} from '../context/UnsavedChangesContext.jsx';
import { hasCommunityPermission } from '../utils/permissionCatalog.js';
import BlockedMessages from '../components/communities/BlockedMessages.jsx';
import { useEffect, useState } from 'react';
import { api } from '../services/api.js';
import Segmented from '../components/ui/Segmented.jsx';
import { useParams } from 'react-router';
import { useCommunityDetail } from '../components/communities/CommunityLayout.jsx';
import Button from '../components/ui/Button.jsx';
import Icon from '../components/ui/Icon.jsx';
import Notice from '../components/ui/Notice.jsx';
import '../styles/members.css';
import '../styles/moderation.css';
import { useCommunityModeration } from '../hooks/useCommunityModeration.js';
import SaveBar from '../components/ui/SaveBar.jsx';
const MAX_REGLAS = 10;
const MAX_LARGO = 100;
const SUGERIDAS = ['acoso', 'spam', 'política', 'spoilers', 'insultos', 'datos personales', 'links a otros sitios'];
function ModerationForm({ moderacion, onSave }) {
  const [activa, setActiva] = useState(moderacion.activa);
  const [reglas, setReglas] = useState(moderacion.reglas);
  const [guardada, setGuardada] = useState(moderacion);
  const [nueva, setNueva] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [ok, setOk] = useState(false), [saveError, setSaveError] = useState('');
  const dirty = activa !== guardada.activa || reglas.join('\n') !== guardada.reglas.join('\n');
  const {markSaved}=useUnsavedChanges(dirty,'Moderación',JSON.stringify([activa,reglas]));
  const bajas = reglas.map((r) => r.toLowerCase());
  const sugeridas = SUGERIDAS.filter((g) => !bajas.includes(g)).slice(0, 6);

  function add(texto = nueva) {
    const regla = texto.trim();
    if (!regla) return;
    if (regla.length > MAX_LARGO) { setError(`Cada regla puede tener hasta ${MAX_LARGO} caracteres.`); return; }
    if (bajas.includes(regla.toLowerCase())) { setError('Esa regla ya está en la lista.'); return; }
    setReglas([...reglas, regla]);
    if (texto === nueva) setNueva('');
    setError(''); setOk(false);
  }
  function remove(regla) {
    setReglas(reglas.filter((r) => r !== regla));
    setOk(false);
  }
  async function save() {
    setBusy(true); setSaveError(''); setOk(false);
    try {
      const saved = await onSave({ activa, reglas });
      setActiva(saved.activa); setReglas(saved.reglas); setGuardada(saved);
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
        <div className="md-rules-head"><h3>Bloquear el mensaje si contiene…</h3><span className="bdg bdg-base md-count">{reglas.length} de {MAX_REGLAS}</span></div>
      {reglas.length > 0 && <div className="md-list">{reglas.map((regla) => <span key={regla} className="md-rule">{regla}
          <button type="button" className="pr" onClick={() => remove(regla)} aria-label={`Quitar ${regla}`}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button></span>)}</div>}
        {reglas.length < MAX_REGLAS ? <>
          <div className="md-new">
            <label className="fl" htmlFor="nueva-regla">Nueva regla</label>
            <div className="md-new-row">
              <span className={`inp md-inp ${error || nueva.length > MAX_LARGO ? 'inp-error' : ''}`}>
                <input id="nueva-regla" type="text" maxLength={120} placeholder="acoso o violencia" value={nueva} disabled={busy}
                  onChange={(e) => { setNueva(e.target.value); setError(''); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); add(); } }} />
                <span className="md-len">{nueva.length}/{MAX_LARGO}</span>
              </span>
              <Button variant="secundario" onClick={() => add()} disabled={!nueva.trim() || busy}><Icon name="mas" size={17} stroke={2.4} />Agregar</Button>
            </div>
            {error && <span className="fld-error" role="alert"><Icon name="error" size={15} stroke={2} />{error}</span>}
          </div>
          {sugeridas.length > 0 && <div className="md-sug-wrap"><span className="li-sub">Sugeridas</span><div className="md-list">
            {sugeridas.map((g) => <button key={g} type="button" className="md-sug pr" onClick={() => add(g)}><Icon name="mas" size={14} stroke={2.4} />{g}</button>)}
          </div></div>}
        </> : <div className="md-max"><Icon name="info" size={18} stroke={2.1} /><span>Llegaste al máximo de {MAX_REGLAS} reglas.</span></div>}
      </div>
    </section>
    {saveError && <Notice tone="error" title={saveError} />}
    <SaveBar dirty={dirty} busy={busy} onSave={save} onDiscard={() => { setActiva(guardada.activa); setReglas(guardada.reglas); setError(''); }} />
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
        : <ModerationForm moderacion={config.moderacion} onSave={save} />;
}
export default function CommunityModerationPage() {
  const { id: param } = useParams();
  const id = /^\d+$/.test(param ?? '') ? Number(param) : NaN;
  const detail = useCommunityDetail();
  const modera = hasCommunityPermission(detail.comunidad, 'GESTIONAR_MODERACION');
  const registro = ['ADMIN', 'PROPIETARIO'].includes(detail.comunidad.miRol);
  const [tab, setTab] = useState(null);
  const [pendientes, setPendientes] = useState(modera ? undefined : 0);
  useEffect(() => {
    setTab(null);
    if (!modera) { setPendientes(0); return; }
    let vivo = true;
    setPendientes(undefined);
    api.get(`/communities/${id}/review/cases?estado=PENDIENTE`).then((r) => { if (vivo) setPendientes(r.items.length); }).catch(() => { if (vivo) setPendientes(0); });
    return () => { vivo = false; };
  }, [id, modera]);
  if (!modera && !registro) return <ModerationSettings detail={detail} />;
  const opciones = [
    ...(modera ? [
      { value: 'pendientes', label: <>Pendientes{pendientes > 0 && <span className="mod-count">{pendientes}</span>}</> },
      { value: 'bloqueados', label: 'Bloqueados' },
      { value: 'reglas', label: 'Reglas e IA' },
    ] : []),
    ...(registro ? [{ value: 'registro', label: 'Registro' }] : []),
  ];
  const actual = tab ?? (modera ? (pendientes > 0 ? 'pendientes' : 'reglas') : 'registro');
  return <div className="mod-stack">
    <Segmented options={opciones} value={actual} onChange={setTab} label="Secciones de moderación" className="mod-tabs" />
    {modera && pendientes === undefined && tab === null ? <SkeletonRows rows={3} avatar={0} label="Cargando moderación…" />
      : actual === 'pendientes' ? <ContentReviewInbox key={`review-${id}`} id={id} onCount={setPendientes} />
      : actual === 'bloqueados' ? <BlockedMessages key={`blocked-${id}`} id={id} />
      : actual === 'reglas' ? <ModerationSettings key={`settings-${id}`} detail={detail} />
      : <AdministrationLog key={`log-${id}`} id={id} />}
  </div>;
}
