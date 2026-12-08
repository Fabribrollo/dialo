import CommunityDisclosure from '../ui/CommunityDisclosure.jsx';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useSocket } from '../../hooks/useSocket.js';
import { useAuth } from '../../hooks/useAuth.js';
import { api } from '../../services/api.js';
import { useNotificationsSummary } from '../shell/notificationsStore.js';
import '../../styles/moderation.css';
import { EVENTS } from '../../constants/events.js';
import { getCommunityRoles } from '../../services/communityRolesService.js';
import { cancelMeeting, createMeeting, getMeetings, setMeetingAttendance, suggestMeeting, updateMeeting } from '../../services/meetingsService.js';
import { COMMUNITY_ROLES } from '../../pages/CommunitiesPage.jsx';
import { BentoCard } from '../ui/Bento.jsx';
import Button from '../ui/Button.jsx';
import Dialog, { ConfirmDialog } from '../ui/Dialog.jsx';
import Field from '../ui/Field.jsx';
import Icon from '../ui/Icon.jsx';
import Notice from '../ui/Notice.jsx';
import { SkeletonRows } from '../ui/Skeleton.jsx';
import '../channels/channelAccess.css';
import './communityMeetings.css';

export const DURACIONES = [[15, '15 min'], [30, '30 min'], [45, '45 min'], [60, '1 hora'], [90, '1 h 30 min'], [120, '2 horas'], [180, '3 horas'], [240, '4 horas']];
export const RECORDATORIOS = [[0, 'Sin recordatorio'], [5, '5 minutos antes'], [10, '10 minutos antes'], [15, '15 minutos antes'], [30, '30 minutos antes'], [60, '1 hora antes'], [1440, '1 dia antes']];
const BASE = ['MODERADOR', 'INTEGRANTE'];
const VISIBLES = 4;

const pad = (n) => String(n).padStart(2, '0');
const localDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const hora = (fecha) => new Date(fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

export function audienceLabel(audiencia) {
  if (audiencia.todos) return 'Toda la comunidad';
  return [...audiencia.roles.map((r) => COMMUNITY_ROLES[r]), ...audiencia.rolesPersonalizados.map((r) => r.nombre)].join(', ');
}

export function useMeetings(id) {
  const [state, setState] = useState({ id: null, items: [], puedoAgendar: false, error: null });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  const socket = useSocket();
  useEffect(() => {
    let alive = true;
    getMeetings(id).then((r) => { if (alive) setState({ id, items: r.items, puedoAgendar: r.puedoAgendar, error: null }); })
      .catch((error) => { if (alive) setState((old) => ({ ...old, id, error })); });
    return () => { alive = false; };
  }, [id, attempt]);
  useEffect(() => {
    if (!socket) return undefined;
    const refresh = (p) => { if (!p?.idComunidad || p.idComunidad === id) reload(); };
    const events = [EVENTS.COMMUNITY_MEETINGS_CHANGED, EVENTS.COMMUNITY_ROLE_UPDATED, EVENTS.COMMUNITY_ROLE_DELETED, EVENTS.COMMUNITY_MEMBER_UPDATED, 'connect'];
    events.forEach((e) => socket.on(e, refresh));
    return () => events.forEach((e) => socket.off(e, refresh));
  }, [socket, id, reload]);
  const ready = state.id === id;
  return { items: ready ? state.items : [], puedoAgendar: ready && state.puedoAgendar, error: ready ? state.error : null, loading: !ready, reload };
}

function MeetingForm({ comunidad, canales, reunion, onClose, onSaved }) {
  const inicio = reunion ? new Date(reunion.fechaInicio) : new Date(Date.now() + 60 * 60000);
  if (!reunion) inicio.setMinutes(0, 0, 0);
  const [titulo, setTitulo] = useState(reunion?.titulo ?? '');
  const [descripcion, setDescripcion] = useState(reunion?.descripcion ?? '');
  const [fecha, setFecha] = useState(localDate(inicio));
  const [horaInicio, setHoraInicio] = useState(localTime(inicio));
  const [duracion, setDuracion] = useState(reunion?.duracionMinutos ?? 60);
  const [recordatorio, setRecordatorio] = useState(reunion?.recordatorioMinutos ?? 15);
  const [idCanal, setIdCanal] = useState(reunion?.canal?.id ?? '');
  const [todos, setTodos] = useState(reunion?.audiencia.todos ?? true);
  const [roles, setRoles] = useState(reunion?.audiencia.roles ?? []);
  const [personalizados, setPersonalizados] = useState(reunion?.audiencia.rolesPersonalizados.map((r) => r.id) ?? []);
  const [disponibles, setDisponibles] = useState([]);
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    getCommunityRoles(comunidad.id).then((r) => { if (alive) setDisponibles(r.items); }).catch(() => {});
    return () => { alive = false; };
  }, [comunidad.id]);
  const toggle = (list, set, value, on) => set(on ? [...list, value] : list.filter((v) => v !== value));
  const [pedido, setPedido] = useState(''), [pensando, setPensando] = useState(false), [ia, setIa] = useState('');
  // La IA solo completa el formulario: la reunion se crea recien cuando tocan Agendar.
  async function completarConIa() {
    if (pedido.trim().length < 5 || pensando) return;
    setPensando(true); setIa(''); setError('');
    try {
      const { propuesta: p } = await suggestMeeting(comunidad.id, pedido.trim());
      const d = new Date(p.fechaInicio);
      setTitulo(p.titulo); setDescripcion(p.descripcion ?? '');
      setFecha(localDate(d)); setHoraInicio(localTime(d));
      setDuracion(p.duracionMinutos); setRecordatorio(p.recordatorioMinutos);
      setIdCanal(p.idCanal && canales.some((c) => c.id === p.idCanal) ? p.idCanal : '');
      setTodos(p.audiencia.todos); setRoles(p.audiencia.roles); setPersonalizados(p.audiencia.rolesPersonalizados);
      setIa(p.enElPasado ? 'Listo, pero la fecha quedó en el pasado: revisala antes de agendar.' : 'Listo. Revisá los datos y tocá Agendar.');
    } catch (e) { setError(e.message); } finally { setPensando(false); }
  }
  const sinAudiencia = !todos && !roles.length && !personalizados.length;

  async function submit(event) {
    event.preventDefault();
    const fechaInicio = new Date(`${fecha}T${horaInicio}`);
    if (Number.isNaN(fechaInicio.getTime())) return setError('Revisá la fecha y la hora.');
    if (fechaInicio.getTime() < Date.now() + 60000) return setError('Elegí una fecha y hora que todavía no haya pasado.');
    if (sinAudiencia) return setError('Elegí al menos un rol o invitá a toda la comunidad.');
    setBusy(true); setError('');
    const body = {
      titulo: titulo.trim(), descripcion: descripcion.trim() || null, fechaInicio: fechaInicio.toISOString(),
      duracionMinutos: Number(duracion), recordatorioMinutos: Number(recordatorio), idCanal: idCanal ? Number(idCanal) : null,
      audiencia: { todos, roles: todos ? [] : roles, rolesPersonalizados: todos ? [] : personalizados },
    };
    try {
      const r = reunion ? await updateMeeting(comunidad.id, reunion.id, body) : await createMeeting(comunidad.id, body);
      onSaved(r.reunion, Boolean(reunion));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return <Dialog open onClose={busy ? undefined : onClose} label={reunion ? 'Editar reunión' : 'Agendar reunión'} className="dlg-confirm mt-dialog mt-editor">
    <h3>{reunion ? 'Editar reunión' : 'Agendar reunión'}</h3>
    <form className="dlg-form" onSubmit={submit} aria-busy={busy}>
      <div className="mt-editor-fields">
        {!reunion && <div className="mt-ia">
          <label className="mt-ia-label" htmlFor="mt-ia-pedido"><Icon name="ia" size={15} stroke={2} />Agendar con IA</label>
          <div className="mt-ia-row">
            <textarea id="mt-ia-pedido" className="mt-ia-input" rows={2} maxLength={600} value={pedido} disabled={pensando || busy}
              placeholder="Ej: repaso del parcial el jueves a las 19, una hora y media, en Sala 1, solo para Equipo"
              onChange={(e) => setPedido(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); completarConIa(); } }} />
            <Button size="sm" variant="secundario" loading={pensando} disabled={pedido.trim().length < 5 || busy} onClick={completarConIa}>{pensando ? 'Armando…' : 'Completar'}</Button>
          </div>
          {ia && <span className="mt-ia-ok" role="status">{ia}</span>}
        </div>}
        <fieldset className="dlg-fieldset" disabled={busy || pensando}>
          <Field label="Título" value={titulo} maxLength={80} required autoFocus onChange={(e) => setTitulo(e.target.value)} placeholder="Ej: Reunión semanal" />
          <Field as="textarea" label="Mensaje para los invitados" value={descripcion} maxLength={500} rows={3} onChange={(e) => setDescripcion(e.target.value)} placeholder="Temario, links o lo que tengan que preparar" />
          <div className="mt-row">
            <Field label="Fecha" type="date" value={fecha} min={localDate(new Date())} required onChange={(e) => setFecha(e.target.value)} />
            <Field label="Hora" type="time" value={horaInicio} required onChange={(e) => setHoraInicio(e.target.value)} />
          </div>
          <div className="mt-row">
            <Field as="select" label="Duración" value={duracion} onChange={(e) => setDuracion(e.target.value)}>
              {DURACIONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Field>
            <Field as="select" label="Recordatorio" value={recordatorio} onChange={(e) => setRecordatorio(e.target.value)}>
              {RECORDATORIOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Field>
          </div>
          <Field as="select" label="Canal de voz" value={idCanal} onChange={(e) => setIdCanal(e.target.value)} note="Opcional: al empezar, el aviso lleva directo a la llamada.">
            <option value="">Sin canal</option>
            {canales.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </Field>
          <fieldset className="cpa-row mt-aud">
            <legend className="fl">Invitados</legend>
            <span className="cpa-pills">
              <label className={`cpa-pill ${todos ? 'cpa-on' : ''}`}><input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} />Toda la comunidad</label>
              {!todos && BASE.map((r) => <label key={r} className={`cpa-pill ${roles.includes(r) ? 'cpa-on' : ''}`}><input type="checkbox" checked={roles.includes(r)} onChange={(e) => toggle(roles, setRoles, r, e.target.checked)} />{COMMUNITY_ROLES[r]}</label>)}
              {!todos && disponibles.map((r) => <label key={r.id} className={`cpa-pill ${personalizados.includes(r.id) ? 'cpa-on' : ''}`}><input type="checkbox" checked={personalizados.includes(r.id)} onChange={(e) => toggle(personalizados, setPersonalizados, r.id, e.target.checked)} />{r.nombre}</label>)}
            </span>
            {!todos && <span className="fld-note">Administración siempre está invitada.</span>}
          </fieldset>
        </fieldset>
        {error && <Notice tone="error" title={error} />}
      </div>
      <div className="dlg-actions">
        <Button variant="secundario" size="sm" disabled={busy} onClick={onClose}>Cancelar</Button>
        <Button type="submit" size="sm" loading={busy} disabled={busy || !titulo.trim() || sinAudiencia}>{busy ? 'Guardando…' : reunion ? 'Guardar cambios' : 'Agendar'}</Button>
      </div>
    </form>
  </Dialog>;
}

function MeetingItem({ comunidad, reunion, onEdit, onCancel, onError, compact }) {
  const inicio = new Date(reunion.fechaInicio);
  const [busy, setBusy] = useState(false);
  async function answer(asiste) {
    setBusy(true);
    try { await setMeetingAttendance(comunidad.id, reunion.id, asiste); } catch (e) { onError(e.message); } finally { setBusy(false); }
  }
  const details = <>
      {reunion.descripcion && <span className="mt-desc">{reunion.descripcion}</span>}
      <span className="mt-meta">
        <span>{audienceLabel(reunion.audiencia)}</span>
        <span>{reunion.asistentes} {reunion.asistentes === 1 ? 'confirmó' : 'confirmaron'}</span>
        {reunion.creador && <span>Agendó {reunion.creador.nombreVisible}</span>}
      </span>
  </>;
  return <li className={`mt-item ${reunion.enCurso ? 'is-live' : ''}`}>
    <span className="mt-date" aria-hidden="true">
      <b>{inicio.getDate()}</b>
      <span>{inicio.toLocaleDateString('es-AR', { month: 'short' }).replace('.', '')}</span>
    </span>
    <div className="mt-body">
      <span className="mt-title">{reunion.titulo}{reunion.enCurso && <span className="bdg bdg-acento">En curso</span>}</span>
      <span className="mt-meta">
        <time dateTime={reunion.fechaInicio}>{inicio.toLocaleDateString('es-AR', { weekday: 'long' })} · {hora(reunion.fechaInicio)} a {hora(reunion.fechaFin)}</time>
        {reunion.canal && <Link className="mt-canal" to={`/comunidades/${comunidad.id}/canales/${reunion.canal.id}`}><Icon name="canalVoz" size={13} stroke={2} />{reunion.canal.nombre}</Link>}
      </span>
      {compact ? <CommunityDisclosure label="Detalles" className="meeting-disclosure">{details}</CommunityDisclosure> : details}
      <span className="mt-actions">
        <span className="mt-rsvp" role="group" aria-label={`¿Vas a ${reunion.titulo}?`}>
          <button type="button" className={`pr mt-opt ${reunion.miAsistencia === true ? 'is-on' : ''}`} aria-pressed={reunion.miAsistencia === true} disabled={busy} onClick={() => answer(true)}><Icon name="check" size={13} stroke={2.4} />Voy</button>
          <button type="button" className={`pr mt-opt ${reunion.miAsistencia === false ? 'is-on' : ''}`} aria-pressed={reunion.miAsistencia === false} disabled={busy} onClick={() => answer(false)}>No voy</button>
        </span>
        {reunion.puedoEditar && <>
          <button type="button" className="lnk mt-lnk" onClick={() => onEdit(reunion)}>Editar</button>
          <button type="button" className="lnk mt-lnk mt-danger" onClick={() => onCancel(reunion)}>Cancelar</button>
        </>}
      </span>
    </div>
  </li>;
}

// Preferencia de la cuenta: vale para las reuniones de todas las comunidades.
function MeetingEmailToggle() {
  const { usuario, setUsuario } = useAuth() ?? {};
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const activo = Boolean(usuario?.preferencias?.reunionesPorCorreo);
  async function cambiar() {
    setBusy(true); setError('');
    try {
      const { usuario: u } = await api.patch('/users/me/preferences', { reunionesPorCorreo: !activo });
      setUsuario(u);
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <div className="mt-mail">
    <span className="mt-mail-text">
      <b id="mt-mail-label">Avisarme por correo</b>
      <small>Te mandamos la invitación para tu calendario y un recordatorio el día antes{usuario?.correo ? ` a ${usuario.correo}` : ''}.</small>
    </span>
    <button type="button" className={`md-sw ${activo ? 'md-sw-on' : ''}`} role="switch" aria-checked={activo} aria-labelledby="mt-mail-label" disabled={busy} onClick={cambiar}><span /></button>
    {error && <Notice tone="error" title={error} />}
  </div>;
}

// enPagina: la seccion Reuniones de la comunidad. enDialogo: la hoja del menu de la comunidad en el celular.
export default function CommunityMeetings({ comunidad, canales, enPagina = false, enDialogo = false }) {
  const { usuario } = useAuth() ?? {};
  const { reuniones, leerReuniones } = useNotificationsSummary();
  const sinLeer = reuniones?.[comunidad.id] ?? 0;
  // Abrir las reuniones marca como leidos sus avisos.
  useEffect(() => { if ((enPagina || enDialogo) && sinLeer) leerReuniones?.(comunidad.id); }, [enPagina, enDialogo, sinLeer, leerReuniones, comunidad.id]);
  const meetings = useMeetings(comunidad.id);
  const [form, setForm] = useState(null);
  const [cancelando, setCancelando] = useState(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [aviso, setAviso] = useState('');
  const [todas, setTodas] = useState(false);
  const voz = canales.filter((c) => c.tipo === 'VOZ' && !c.bloqueado);
  const visibles = todas || enPagina ? meetings.items : meetings.items.slice(0, VISIBLES);

  async function confirmCancel() {
    setBusy(true); setError('');
    try {
      await cancelMeeting(comunidad.id, cancelando.id);
      setCancelando(null); setAviso('Reunión cancelada. Avisamos a los invitados.');
      meetings.reload();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  const Caja = enPagina || enDialogo ? 'div' : BentoCard;
  return <Caja {...(enPagina || enDialogo ? {} : { span: 2 })} className={enPagina ? 'mt-panel mt-page' : enDialogo ? 'mt-panel' : 'cd-card mt-card'}>
    <div className="cd-head">
      {enPagina ? <span className="cm-count">{meetings.items.length} {meetings.items.length === 1 ? 'reunión' : 'reuniones'}</span> : <h2>Reuniones</h2>}
      {meetings.puedoAgendar && <Button size="sm" onClick={() => { setAviso(''); setForm({}); }}><Icon name="mas" size={14} stroke={2.4} />Agendar</Button>}
    </div>
    {meetings.loading && <SkeletonRows rows={2} avatar={44} square label="Cargando reuniones…" />}
    {meetings.error && <Notice tone="error" title="No se pudieron cargar las reuniones." actionLabel="Reintentar" onAction={meetings.reload} />}
    {aviso && <Notice tone="exito" title={aviso} />}
    {error && !cancelando && <Notice tone="error" title={error} />}
    {!meetings.loading && !meetings.error && !meetings.items.length && <span className="cd-state"><Icon name="reloj" size={15} stroke={2} />{meetings.puedoAgendar ? 'No hay reuniones agendadas. Agendá una y avisamos a los invitados.' : 'No hay reuniones agendadas para vos.'}</span>}
    {visibles.length > 0 && <ul className="mt-list">
      {visibles.map((r) => <MeetingItem key={r.id} comunidad={comunidad} reunion={r} compact={enDialogo} onError={setError}
        onEdit={(x) => { setAviso(''); setForm({ reunion: x }); }} onCancel={(x) => { setError(''); setCancelando(x); }} />)}
    </ul>}
    {!enPagina && meetings.items.length > VISIBLES && <button type="button" className="lnk cd-more" onClick={() => setTodas((v) => !v)}>{todas ? 'Ver menos' : `Ver las ${meetings.items.length}`}</button>}
    {!meetings.loading && !meetings.error && usuario && <MeetingEmailToggle />}
    {form && <MeetingForm comunidad={comunidad} canales={voz} reunion={form.reunion} onClose={() => setForm(null)}
      onSaved={(_, editada) => { setForm(null); setAviso(editada ? 'Cambios guardados.' : 'Reunión agendada. Avisamos a los invitados.'); meetings.reload(); }} />}
    <ConfirmDialog open={Boolean(cancelando)} title={`¿Cancelar «${cancelando?.titulo ?? ''}»?`} confirmLabel="Cancelar reunión" cancelLabel="Volver"
      loading={busy} error={error} onConfirm={confirmCancel} onCancel={() => { setCancelando(null); setError(''); }}>
      Les avisamos a los invitados que se canceló.
    </ConfirmDialog>
  </Caja>;
}

// Boton resaltado en la barra de canales mientras hay una reunion en curso: lleva a su canal de voz o a Reuniones.
export function LiveMeetingButton({ comunidad }) {
  const meetings = useMeetings(comunidad.id);
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAhora(Date.now()), 30000); return () => clearInterval(t); }, []);
  const vivas = meetings.items.filter((r) => new Date(r.fechaInicio).getTime() <= ahora && ahora < new Date(r.fechaFin).getTime());
  if (!vivas.length) return null;
  const r = vivas[0];
  const destino = r.canal ? `/comunidades/${comunidad.id}/canales/${r.canal.id}` : `/comunidades/${comunidad.id}/reuniones`;
  const nombre = vivas.length > 1 ? `${vivas.length} reuniones en curso` : `En curso: ${r.titulo}`;
  return <Link to={destino} className="lg pr mt-live" title={nombre} aria-label={r.canal ? `${nombre}. Entrar a ${r.canal.nombre}` : `${nombre}. Ver reuniones`}>
    <span className="mt-live-dot" aria-hidden="true" /><Icon name="calendario" size={16} stroke={2} /><span className="mt-live-text">{nombre}</span>
  </Link>;
}
