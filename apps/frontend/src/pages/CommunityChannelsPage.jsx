import { createPortal } from 'react-dom';
import ChannelPlanPanel from '../components/channels/ChannelPlanPanel.jsx';
import Skeleton, { SkeletonMessages, SkeletonRows } from '../components/ui/Skeleton.jsx';
import {useGuardedAction} from '../context/UnsavedChangesContext.jsx';
import {useDraftMap} from '../context/DraftsContext.jsx';
import ChannelSettings from '../components/channels/ChannelSettings.jsx';
import ChannelMemberActions from '../components/channels/ChannelMemberActions.jsx';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useChannels } from '../hooks/useChannels.js';
import { useAuth } from '../hooks/useAuth.js';
import { rememberCommunityChannel } from '../utils/communityEntry.js';
import { useMobileLayout } from '../hooks/useMobileLayout.js';
import CommunityActionDialog from '../components/communities/CommunityActionDialog.jsx';
import { useCommunityDetail } from '../components/communities/CommunityLayout.jsx';
import { CommunityMenu } from '../components/communities/CommunityNav.jsx';
import ChannelForm, { CHANNEL_TYPES } from '../components/channels/ChannelForm.jsx';
import ChannelRequests, {LockedChannel} from '../components/channels/ChannelRequests.jsx';
import ChannelAccessForm from '../components/channels/ChannelAccessForm.jsx';
import ChannelList from '../components/channels/ChannelList.jsx';
import ChannelRail from '../components/channels/ChannelRail.jsx';
import CreateChannelWizard from '../components/channels/CreateChannelWizard.jsx';
import ChannelChat from '../components/channel-chat/ChannelChat.jsx';
import CallPanel from '../components/calls/CallPanel.jsx';
import VoiceSidePanel from '../components/calls/VoiceSidePanel.jsx';
import ChatSearch from '../components/chat/ChatSearch.jsx';
import { SharedToggle } from '../components/shell/SharedSidePanel.jsx';
import { MeetingsButton } from '../components/communities/CommunityMeetings.jsx';
import Button from '../components/ui/Button.jsx';
import Dialog from '../components/ui/Dialog.jsx';
import Icon from '../components/ui/Icon.jsx';
import Notice from '../components/ui/Notice.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { deleteChannel, orderChannels } from '../services/channelsService.js';
import { useSocket } from '../hooks/useSocket.js';
import { EVENTS } from '../constants/events.js';

const silenceUntil = (silencio) => silencio?.fechaVencimiento
  ? `Vence el ${new Date(silencio.fechaVencimiento).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })}.`
  : 'No tiene vencimiento.';
import '../styles/members.css';
import '../components/channels/channelList.css';
import { usePageTitle } from '../hooks/usePageTitle.js';

function ChannelsWorkspace({ comunidad, refreshCommunity, compact, searchSlot }) {
  const { canalId: param } = useParams();
  const mobile = useMobileLayout();
  const list = useChannels(comunidad.id, true);
  const socket = useSocket();
  // Un silencio nuevo, levantado o vencido cambia lo que esta cuenta puede hacer (F-14).
  useEffect(() => {
    if (!socket) return;
    const changed = ({ idComunidad }) => { if (idComunidad === comunidad.id) refreshCommunity?.(); };
    socket.on(EVENTS.COMMUNITY_MODERATION_CHANGED, changed);
    return () => socket.off(EVENTS.COMMUNITY_MODERATION_CHANGED, changed);
  }, [socket, comunidad.id, refreshCommunity]);
  const base = `/comunidades/${comunidad.id}/canales`;
  const [search] = useSearchParams();
  const creating = param === 'nuevo';
  const selectedId = /^\d+$/.test(param ?? '') ? Number(param) : NaN;
  const selected = list.items.find((c) => c.id === selectedId);
  const { usuario } = useAuth() ?? {};
  useEffect(() => rememberCommunityChannel(usuario?.id, comunidad.id, selected), [usuario?.id, comunidad.id, selected]);
  usePageTitle(selected ? `${selected.nombre} · ${comunidad.nombre}` : null, 2);
  const canManage = ['PROPIETARIO','ADMIN'].includes(comunidad.miRol)||comunidad.misPermisos?.includes('GESTIONAR_CANALES')||selected?.misPermisos.includes('GESTIONAR_CANALES');
  const [drafts, setDrafts] = useDraftMap('canal');
  const guard=useGuardedAction();
  const [settingsTab,setSettingsTab]=useState('general');
  const [mode, setMode] = useState(null), [seed, setSeed] = useState(0), [confirm, setConfirm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState('');
  const alive = useRef(false), pending = useRef(false), seen = useRef(null), currentSelection = useRef(null), trigger = useRef(null);
  const editTrigger = useRef(null), previousMode = useRef(null);
  currentSelection.current = selectedId;
  const navigate = useNavigate();
  const locked = selected && (selected.bloqueado === true || !selected.misPermisos.includes('VER'));
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const { state: routeState } = useLocation();
  const [buscar, setBuscar] = useState('');
  useEffect(() => { setMode(null);setSettingsTab('general'); setConfirm(false); setError(''); setBuscar(''); }, [param]);
  useEffect(()=>{if(search.has('solicitudes')&&canManage&&selected?.privado)setMode('settings-requests');},[param,search,canManage,selected?.privado]);
  useEffect(() => {
    if (!mode && previousMode.current) (()=>{const el=editTrigger.current;if(el?.isConnected)return el.focus();const label=el?.getAttribute('aria-label');[...document.querySelectorAll('button[aria-label]')].find(b=>b.getAttribute('aria-label')===label)?.focus();})();
    previousMode.current = mode;
  }, [mode]);
  useEffect(() => {
    if (selected) seen.current = selected.id;
    else if (seen.current === selectedId && !list.loading) {
      seen.current = null; setMode(null); setConfirm(false);
      setNotice('El canal se eliminó o ya no tenés acceso.'); navigate(base, { replace: true });
    }
  }, [selected, selectedId, list.loading, base, navigate]);
  const refresh = () => { refreshCommunity(); list.markStale(); list.reload(); };
  const reloadEditor = async () => {
    refreshCommunity();
    if (await list.reload()) { if (alive.current) setSeed((n) => n + 1); }
  };
  async function reorder(orden) {
    if (pending.current || !canManage) return;
    pending.current = true; setBusy(true); setError(''); setNotice('');
    try {
      await orderChannels(comunidad.id, orden);
      if (alive.current) { setNotice('Orden de canales guardado.'); list.reload(); }
    } catch (e) {
      if (alive.current) { setError(e.code === 'INVALID_ORDER' ? 'La lista de canales cambió. Actualizá y volvé a ordenar.' : e.message); refresh(); }
    } finally { pending.current = false; if (alive.current) setBusy(false); }
  }
  function saved(canal) {
    list.reload(); setMode(null); setEditing(null); setNotice(creating ? 'Canal creado.' : 'Canal actualizado.');
    if (creating) navigate(`${base}/${canal.id}`);
  }
  async function remove(canal) {
    try { await deleteChannel(canal.id); }
    catch (e) { if ([403, 404].includes(e.status)) refresh(); throw e; }
    if (!alive.current) return;
    list.mutate((items) => items.filter((c) => c.id !== canal.id)); list.reload(); setNotice('Canal eliminado.'); setEditing(null);
    if (currentSelection.current === canal.id) navigate(base, { replace: true });
  }

  const texto = list.items.filter((c) => c.tipo === 'TEXTO').length;
  const voz = list.items.length - texto;
  const target = selected ?? editing;
  // Entrando a un canal mientras cargan: se muestra el canal, no la lista vacia.
  const abriendo = !selected && !Number.isNaN(selectedId) && list.loading;

  return <>
    {routeState?.notice && <Notice tone="exito" title={routeState.notice} />}
    {notice && <Notice tone="exito" title={notice} />}
    {error && <Notice tone="error" title={error} />}
    {list.error && <Notice tone="error" title={list.error.message} actionLabel="Reintentar canales" onAction={refresh} />}

    {comunidad.miRol==='PROPIETARIO'&&mode==='plan'&&<ChannelPlanPanel id={comunidad.id} onCancel={()=>setMode(null)} onDone={()=>{setMode(null);setNotice('Plan aplicado.');list.reload();}}/>}
    {abriendo && <section className="chd" aria-label="Cargando canal" aria-busy="true">
      {!mobile && <header className="chd-head">
        <span className="chd-title"><CommunityMenu comunidad={comunidad} channels={list.items} /><Skeleton width={180} height={34} radius={12} /></span>
      </header>}
      <SkeletonMessages label="Cargando canal…" />
    </section>}
    {!abriendo && !selected && mode !== 'plan' && mode !== 'access' && !mode?.startsWith('settings') && <>
      <div className="chl-bar">
        <span className="chl-count">{list.items.length} {list.items.length === 1 ? 'canal' : 'canales'} · {texto} de texto y {voz} de voz</span>
        <span className="chl-actions">
          {comunidad.miRol==='PROPIETARIO'&&<Button variant="secundario" onClick={()=>setMode('plan')}><Icon name="ia" size={15} stroke={2} />Organizar con IA</Button>}
          {canManage && <Button onClick={() => navigate(`${base}/nuevo`)}><Icon name="mas" size={15} stroke={2.2} />Crear canal</Button>}
        </span>
      </div>
      {list.loading ? <SkeletonRows rows={4} avatar={32} square label="Cargando canales…" /> : <>
        {!list.error && list.items.length === 0 && <EmptyState icon="canalTexto" title="No hay canales disponibles para tu cuenta." />}
        {list.items.length > 0 && <ChannelList compact={compact} items={list.items} base={base} canManage={canManage} disabled={busy || list.refreshing} onReorder={reorder}
          onEdit={(canal, el) => { editTrigger.current = el; setEditing(canal);setMode('settings'); }} />}
      </>}
      {param && !creating && !list.loading && !list.refreshing && (
        <div className="cs-error"><h2 className="cs-title">Canal no disponible</h2><p className="cs-text">El canal se eliminó o ya no tenés acceso.</p><Button size="sm" onClick={() => navigate(base)}>Volver a los canales</Button></div>
      )}
    </>}

    <Dialog open={creating} onClose={() => navigate(base)} label="Crear canal" className={canManage ? 'ccw-dialog' : 'chd-dialog'}>
      {canManage ? <CreateChannelWizard key={`new-${comunidad.id}`} idComunidad={comunidad.id} onCancel={() => navigate(base)}
        onCreated={() => { list.reload(); setNotice('Canal creado.'); }} onOpen={(canal) => navigate(`${base}/${canal.id}`)} />
        : <Notice tone="error" title="Tu rol no permite crear canales." />}
    </Dialog>

    <Dialog open={Boolean(editing) && mode !== 'access'&&!mode?.startsWith('settings')} onClose={() => guard(()=>setEditing(null))} label="Editar canal" className="chd-dialog" returnFocusRef={editTrigger}>
      {editing && <ChannelForm key={`${editing.id}-edit-${seed}`} canal={editing} version={list.version(editing.id)}
        onSaved={saved} onCancel={() => setEditing(null)} onReload={reloadEditor} onUnavailable={refresh}
        onEditAccess={() => setMode('access')} onDelete={(el) => { trigger.current = el; setConfirm(true); }} />}
    </Dialog>

    {selected && mode !== 'access' && !mode?.startsWith('settings') && <section className="chd" aria-label="Detalle del canal">
      {!mobile && <header className="chd-head">
        <Link to={base} className="lg pr dm-back" aria-label="Volver"><span><Icon name="chevron" size={18} stroke={2} /></span></Link>
        <span className="chd-title">
          <CommunityMenu comunidad={comunidad} channels={list.items} />
          <h1 className="dsp"><Icon name={selected.tipo === 'TEXTO' ? 'canalTexto' : 'canalVoz'} size={26} stroke={2.2} />{selected.nombre}</h1>
        </span>
      </header>}

      {locked && <LockedChannel key={selected.id} canal={selected} onChanged={list.reload}/>}
      {mobile && searchSlot && !mode && !locked && selected.tipo === 'TEXTO' && createPortal(
        <ChatSearch key={selected.id} onChange={setBuscar} />, searchSlot
      )}
      {!mobile && (
        <ChannelRail items={list.items} base={base} selectedId={selected.id}>
          {!mode && <>{selected.tipo === 'TEXTO' && !locked && <ChatSearch key={selected.id} value={buscar} onChange={setBuscar} />}<MeetingsButton comunidad={comunidad} canales={list.items} /><SharedToggle /></>}
        </ChannelRail>
      )}
      {selected.tipo === 'TEXTO' && !locked && !selected.misPermisos.includes('ESCRIBIR') && (['TEXTO', 'AMBOS'].includes(comunidad.miSilencio?.alcance)
        ? <Notice tone="conflicto" title="Te silenciaron en esta comunidad">{silenceUntil(comunidad.miSilencio)} Podés leer, pero no escribir.</Notice>
        : <Notice tone="conflicto" title="Este canal es de solo lectura para tu cuenta">Podés leer, pero no escribir.</Notice>)}
      {selected.tipo !== 'TEXTO' && !locked && !mode && <CallPanel key={selected.id} canal={selected} />}
      {selected.tipo === 'TEXTO' && !locked && <VoiceSidePanel canales={list.items.filter((c) => c.tipo !== 'TEXTO' && c.misPermisos.includes('VER'))} base={base} />}
      {selected.tipo === 'TEXTO' && !locked && !mode && <ChannelChat key={selected.id} canal={selected} buscar={buscar} setBuscar={setBuscar} draft={drafts[selected.id] ?? ''}
        setDraft={(value) => setDrafts((old) => ({ ...old, [selected.id]: typeof value === 'function' ? value(old[selected.id] ?? '') : value }))} />}
      {canManage && mode === 'requests' && <ChannelRequests key={selected.id} canal={selected} onChanged={refresh} onCancel={()=>{setMode(null);navigate(`${base}/${selected.id}`,{replace:true});}}/>}
      {canManage && mode === 'edit' && <div className="chd-panel"><ChannelForm key={`${selected.id}-edit-${seed}`} canal={selected} version={list.version(selected.id)}
        onSaved={saved} onCancel={() => setMode(null)} onReload={reloadEditor} onUnavailable={refresh} /></div>}
    </section>}

    {canManage && mode === 'access' && target && <ChannelAccessForm key={`${target.id}-access-${seed}`} canal={target} version={list.version(target.id)}
      onSaved={() => { list.reload(); setMode(null); setEditing(null); setNotice('Permisos guardados.'); }} onCancel={() => setMode(null)}
      onReload={reloadEditor} onUnavailable={refresh} />}

    {target&&mode?.startsWith('settings')&&<ChannelSettings key={`${target.id}-settings-${seed}`} canal={target} admin={['ADMIN','PROPIETARIO'].includes(comunidad.miRol)} initial={mode==='settings-requests'?'requests':settingsTab} onTabChange={setSettingsTab} version={list.version(target.id)} onSaved={()=>{setNotice('Ajustes guardados.');list.reload();setMode(null);setEditing(null);}} onCancel={()=>{setMode(null);setEditing(null);navigate(selected?`${base}/${selected.id}`:base,{replace:true});}} onReload={reloadEditor} onUnavailable={refresh} onDelete={el=>{trigger.current=el;setConfirm(true);}}/>}

    {canManage && confirm && target && <CommunityActionDialog title={`¿Eliminar «${target.nombre}»?`}
      description="Se eliminan el canal, sus mensajes y sus permisos. No se puede deshacer."
      confirmLabel="Eliminar canal" returnFocusRef={trigger} onClose={() => setConfirm(false)} onConfirm={() => remove(target)} />}
  </>;
}

export default function CommunityChannelsPage() {
  const { id: param } = useParams();
  const id = /^\d+$/.test(param ?? '') ? Number(param) : NaN;
  const detail = useCommunityDetail();
  return <>
    {detail.error && <Notice tone="error" title="No se pudo actualizar la comunidad." actionLabel="Reintentar" onAction={detail.reload} />}
    <ChannelsWorkspace key={id} compact={detail.inCommunitySheet} searchSlot={detail.searchSlot} comunidad={detail.comunidad} refreshCommunity={detail.reload} />
  </>;
}
