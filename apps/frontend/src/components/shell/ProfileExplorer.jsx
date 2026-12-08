import { useMobileLayout } from '../../hooks/useMobileLayout.js';
import Icon from '../ui/Icon.jsx';
import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Link,useLocation} from 'react-router';
import {useAuth} from '../../hooks/useAuth.js';
import {useSocket} from '../../hooks/useSocket.js';
import {api} from '../../services/api.js';
import {avisar} from './systemToastsStore.js';
import RightPanel from './RightPanel.jsx';
import Dialog,{ConfirmDialog} from '../ui/Dialog.jsx';
import Avatar from '../ui/Avatar.jsx';
import CommunityTile from '../ui/CommunityTile.jsx';
import Button from '../ui/Button.jsx';
import Notice from '../ui/Notice.jsx';
import { ScreenSkeleton } from '../ui/Skeleton.jsx';
import Menu from '../ui/Menu.jsx';
import ProfileFriendActions from './ProfileFriendActions.jsx';
import SharedInChat,{SharedDirectory} from './SharedInChat.jsx';
import SharedSidePanel from './SharedSidePanel.jsx';
import { presenciaDe } from '../../utils/presence.js';
import {openProfile} from '../../utils/profiles.js';
export {openProfile};
export function DefaultChannel({canal,voces=[],base}){const id=canal?.id,nombre=canal?.nombre,lista=useRef(voces);lista.current=voces;const clave=voces.map(c=>`${c.id}:${c.nombre}`).join('|');useEffect(()=>{window.dispatchEvent(new CustomEvent('dialo:default-channel',{detail:id?{id,nombre,voces:lista.current,base}:null}));return()=>window.dispatchEvent(new CustomEvent('dialo:default-channel',{detail:null}));},[id,nombre,clave,base]);return null;}
export function DefaultProfile({user}){useEffect(()=>{window.dispatchEvent(new CustomEvent('dialo:default-profile',{detail:user}));return()=>window.dispatchEvent(new CustomEvent('dialo:default-profile',{detail:null}));},[user]);return null;}
export default function ProfileExplorer(){
 const mobile=useMobileLayout();
 const [profileError, setProfileError] = useState(null);
 const {usuario}=useAuth(),socket=useSocket(),location=useLocation(),[selected,setSelected]=useState(null),[more,setMore]=useState(false),[fallback,setFallback]=useState(null),[profile,setProfile]=useState(null),[relation,setRelation]=useState(null),[wide,setWide]=useState(()=>window.innerWidth>=1366),[open,setOpen]=useState(false),[search,setSearch]=useState(false),[report,setReport]=useState(false),[reason,setReason]=useState(''),[community,setCommunity]=useState(''),[blocking,setBlocking]=useState(false),[busy,setBusy]=useState(false),[oculto,setOculto]=useState(false),[directorio,setDirectorio]=useState(false),[canalBase,setCanalBase]=useState(null);
 useLayoutEffect(()=>{const canalDefecto=e=>{setCanalBase(e.detail);setDirectorio(false);},select=e=>{setSelected(e.detail.id);setOpen(true);setOculto(false);setDirectorio(false);},defaults=e=>setFallback(e.detail),resize=()=>setWide(window.innerWidth>=1366),searching=e=>setSearch(e.detail);window.addEventListener('dialo:profile',select);window.addEventListener('dialo:default-channel',canalDefecto);window.addEventListener('dialo:default-profile',defaults);window.addEventListener('resize',resize);window.addEventListener('dialo:search-toggle',searching);return()=>{window.removeEventListener('dialo:profile',select);window.removeEventListener('dialo:default-channel',canalDefecto);window.removeEventListener('dialo:default-profile',defaults);window.removeEventListener('resize',resize);window.removeEventListener('dialo:search-toggle',searching);};},[]);
 useEffect(()=>{setSelected(null);setOpen(false);setOculto(false);setDirectorio(false);setReport(false);setBlocking(false);setSearch(false);},[location.pathname]);const id=selected??fallback?.id;
 useEffect(()=>{if(!id){setProfile(null);return;}let active=true;setProfileError(null);setProfile(fallback?.id===id?fallback:null);setRelation(null);Promise.all([api.get(`/users/${id}`),api.get(`/features/people/${id}`)]).then(([p,r])=>{if(active){setProfile(p.usuario);setRelation(r);setCommunity(r.comunidades?.[0]?.id??'');}}).catch(e=>{if(active){setProfileError({id});if(!selected||fallback?.id===id)avisar({tipo:'error',texto:e.message});}});return()=>{active=false;};},[id]);
 useEffect(()=>{const update=({usuario:u})=>{if(u.id===id)setProfile(old=>({...old,...u}));};socket?.on('user:updated',update);return()=>socket?.off('user:updated',update);},[socket,id]);
 if(!selected&&!search&&canalBase&&wide)return <SharedSidePanel canal={canalBase} miId={usuario.id} directorio={directorio} setDirectorio={setDirectorio}/>;
 const vivo=fallback?.id===id?fallback:null;const user=profile?.id===id&&profile?(vivo?{...profile,disponibilidad:vivo.disponibilidad,enLinea:vivo.enLinea}:profile):vivo;if((!user&&!selected)||search)return null;
 const chatId=Number(/^\/conversaciones\/(\d+)/.exec(location.pathname)?.[1])||null;
 const enChat=Boolean(chatId&&user&&fallback?.id===user.id);
 const close=()=>{if(chatId&&fallback&&selected&&selected!==fallback.id){setSelected(null);setOpen(false);return;}if(enChat){setSelected(null);setOpen(false);setOculto(true);return;}setSelected(null);setFallback(null);setOpen(false);};
 if(oculto&&enChat&&!selected)return null;
 
 const profileMetadata = user?.fechaCreacion && <section className="public-profile-section">
   <h3>Miembro de Dialo desde</h3>
   <p>{new Date(user.fechaCreacion).toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric'})}</p>
 </section>;
 const loadingProfile = !user && profileError?.id !== id;
 const profileLabel = user ? 'Perfil de ' + user.nombreVisible : 'Perfil de usuario';
 const content = !user ? (
   <>
     <button type="button" className="profile-close" aria-label="Cerrar perfil" onClick={close}><Icon name="cerrar" size={16} /></button>
     {loadingProfile ? <ScreenSkeleton kind="profile" label="Cargando perfil…" /> : <Notice tone="error" title="No se pudo cargar el perfil" />}
   </>
 ) : enChat&&directorio?<div className="public-profile profile-card-v2"><SharedDirectory idConversacion={chatId} miId={usuario.id} otro={user} onVolver={()=>setDirectorio(false)}/></div>:<div className="public-profile profile-card-v2"><div className={user.portadaUrl ? "profile-banner has-cover" : "profile-banner"}>{user.portadaUrl&&<img src={user.portadaUrl} alt="Portada del perfil"/>}</div><button type="button" className="profile-close" aria-label="Cerrar perfil" onClick={close}><Icon name="cerrar" size={16} stroke={2.2}/></button><div className="public-profile-identity"><Avatar nombre={user.nombreVisible} foto={user.fotoUrl} color={user.colorAvatar} size={80} presence={presenciaDe(user)}/><div className="public-profile-name"><h2>{user.nombreVisible}</h2><small>@{user.nombreUsuario}</small></div></div>{user.informacionPersonal&&<section className="public-profile-section"><h3>Acerca de mí</h3><p>{user.informacionPersonal}</p></section>}{mobile && profileMetadata ? <details className="mobile-disclosure public-profile-details"><summary>Detalles del perfil<Icon name="chevron" size={16}/></summary>{profileMetadata}</details> : profileMetadata}<section className="public-profile-section"><h3>Comunidades en común · {relation?.comunidades?.length??0}</h3><ul>{relation?.comunidades?.map(c=><li key={c.id}><Link to={`/comunidades/${c.id}`}><CommunityTile nombre={c.nombre} imagen={c.imagenUrl} size={24}/><span>{c.nombre}</span></Link></li>)}</ul>{relation&&!relation.comunidades?.length&&<p>No comparten comunidades.</p>}</section>{enChat&&<SharedInChat compact={mobile} idConversacion={chatId} miId={usuario.id} otro={user} siempre onVerTodo={()=>setDirectorio(true)}/>}{user.id!==usuario.id&&<div className="public-profile-actions">{!relation?.bloqueado&&<ProfileFriendActions user={user} inChat={enChat} onDone={close}/>}<span className="pp-more"><button type="button" className="btn lg pp-more-trigger pr" disabled={!relation} aria-haspopup="menu" aria-expanded={more} onClick={()=>setMore(v=>!v)}><Icon name="puntos" size={18}/>Más opciones</button><Menu open={more} onClose={()=>setMore(false)} label="Más opciones" className="pp-more-menu"><button type="button" role="menuitem" className="mi" onClick={()=>{setMore(false);setBlocking(true);}}>{relation?.bloqueado?'Desbloquear usuario':'Bloquear usuario'}</button>{Boolean(relation?.comunidades?.length)&&<button type="button" role="menuitem" className="mi" onClick={()=>{setMore(false);setReport(true);}}>Reportar en comunidad</button>}</Menu></span></div>}</div>;
 return <>{wide&&/^\/(conversaciones|comunidades)\//.test(location.pathname)?<RightPanel label={profileLabel}>{content}</RightPanel>:<Dialog open={open} label={profileLabel} className="profile-dialog" onClose={close}>{content}</Dialog>}<ConfirmDialog open={blocking} title={relation?.bloqueado?'¿Desbloquear usuario?':'¿Bloquear usuario?'} confirmLabel={relation?.bloqueado?'Desbloquear':'Bloquear'} loading={busy} onCancel={()=>setBlocking(false)} onConfirm={async()=>{setBusy(true);try{const wasBlocked=relation.bloqueado;await api.put(`/features/people/${id}/block`,{bloqueado:!wasBlocked});setRelation(r=>({...r,bloqueado:!wasBlocked}));setBlocking(false);avisar({texto:wasBlocked?'Usuario desbloqueado. Para conversar, vuelvan a agregarse.':'Usuario bloqueado. La amistad se eliminó.'});}catch(e){avisar({tipo:'error',texto:e.message});}finally{setBusy(false);}}}>{relation?.bloqueado?'La amistad no se restablece automáticamente.':'Se eliminarán la amistad y las solicitudes pendientes. El historial de conversación se conserva.'}</ConfirmDialog><Dialog open={report} label="Reportar en comunidad" className="feature-dialog" onClose={()=>setReport(false)}><h2>Reportar en comunidad</h2><form onSubmit={async e=>{e.preventDefault();if(busy)return;setBusy(true);try{await api.post(`/features/people/${id}/reports`,{motivo:reason,idComunidad:Number(community)});setReport(false);setReason('');avisar({texto:'Reporte enviado a la administración de la comunidad.'});}catch(error){avisar({tipo:'error',texto:error.message});}finally{setBusy(false);}}}><label>Comunidad<select required value={community} onChange={e=>setCommunity(e.target.value)}>{relation?.comunidades?.map(c=><option value={c.id} key={c.id}>{c.nombre}</option>)}</select></label><label>Motivo<textarea required minLength={5} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label><Button type="submit" loading={busy}>Enviar reporte</Button><Button variant="secundario" onClick={()=>setReport(false)}>Cancelar</Button></form></Dialog></>;
}
