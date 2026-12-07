import { useEffect, useState } from 'react';
import { useUnsavedChanges } from '../../context/UnsavedChangesContext.jsx';
import { getMeetingSettings, saveMeetingSettings } from '../../services/meetingsService.js';
import { COMMUNITY_ROLES } from '../../pages/CommunitiesPage.jsx';
import Notice from '../ui/Notice.jsx';
import SaveBar from '../ui/SaveBar.jsx';
import { SkeletonRows } from '../ui/Skeleton.jsx';
import '../channels/channelAccess.css';
import './communityMeetings.css';

const BASE = ['MODERADOR', 'INTEGRANTE'];
const same = (a, b) => [...a].sort().join() === [...b].sort().join();

// Quien puede agendar reuniones, ademas de administracion.
export default function MeetingSettings({ id }) {
  const [guardada, setGuardada] = useState(null);
  const [roles, setRoles] = useState([]), [personalizados, setPersonalizados] = useState([]);
  const [error, setError] = useState(null), [saveError, setSaveError] = useState(''), [busy, setBusy] = useState(false), [ok, setOk] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(null);
    getMeetingSettings(id).then((s) => { if (!alive) return; setGuardada(s); setRoles(s.roles); setPersonalizados(s.rolesPersonalizados); })
      .catch((e) => { if (alive) setError(e); });
    return () => { alive = false; };
  }, [id, attempt]);
  const dirty = Boolean(guardada) && (!same(roles, guardada.roles) || !same(personalizados, guardada.rolesPersonalizados));
  const { markSaved } = useUnsavedChanges(dirty, 'Reuniones', JSON.stringify([roles, personalizados]));
  const toggle = (list, set, value, on) => { set(on ? [...list, value] : list.filter((v) => v !== value)); setOk(false); };

  async function save() {
    setBusy(true); setSaveError('');
    try {
      const s = await saveMeetingSettings(id, { roles, rolesPersonalizados: personalizados });
      setGuardada(s); setRoles(s.roles); setPersonalizados(s.rolesPersonalizados); setOk(true); markSaved();
    } catch (e) { setSaveError(e.message); } finally { setBusy(false); }
  }

  if (error) return <Notice tone="error" title={error.message} actionLabel="Reintentar" onAction={() => setAttempt((n) => n + 1)} />;
  if (!guardada) return <SkeletonRows rows={2} avatar={0} label="Cargando reuniones…" />;
  return <div className="md">
    <section className="set-card">
      <header className="set-head"><h2>Quién puede agendar reuniones</h2>
      <p>Las reuniones aparecen en el resumen de la comunidad y les llega una notificación a los invitados, con recordatorio antes de empezar. Propietario y administración siempre pueden agendar.</p></header>
      <fieldset className="cpa-row">
        <legend className="fl">Roles base</legend>
        <span className="cpa-pills">
          {['PROPIETARIO', 'ADMIN'].map((r) => <label key={r} className="cpa-pill cpa-on"><input type="checkbox" checked disabled />{COMMUNITY_ROLES[r]}</label>)}
          {BASE.map((r) => <label key={r} className={`cpa-pill ${roles.includes(r) ? 'cpa-on' : ''}`}><input type="checkbox" checked={roles.includes(r)} onChange={(e) => toggle(roles, setRoles, r, e.target.checked)} />{COMMUNITY_ROLES[r]}</label>)}
        </span>
      </fieldset>
      <fieldset className="cpa-row">
        <legend className="fl">Roles personalizados</legend>
        {guardada.disponibles.length ? <span className="cpa-pills">
          {guardada.disponibles.map((r) => <label key={r.id} className={`cpa-pill ${personalizados.includes(r.id) ? 'cpa-on' : ''}`}><input type="checkbox" checked={personalizados.includes(r.id)} onChange={(e) => toggle(personalizados, setPersonalizados, r.id, e.target.checked)} />{r.nombre}</label>)}
        </span> : <span className="cd-state">Todavía no hay roles personalizados. Podés crearlos en Roles.</span>}
      </fieldset>
    </section>
    {saveError && <Notice tone="error" title={saveError} />}
    <SaveBar soloConCambios dirty={dirty} busy={busy} onSave={save} onDiscard={() => { setRoles(guardada.roles); setPersonalizados(guardada.rolesPersonalizados); setSaveError(''); }} />
    {!dirty && ok && <Notice tone="exito" title="Permisos de reuniones guardados" />}
  </div>;
}
