import {useUnsavedChanges} from '../../context/UnsavedChangesContext.jsx';
import {useEffect,useRef,useState} from 'react';
import {useSocket} from '../../hooks/useSocket.js';
import {getCommunityMembers} from '../../services/communitiesService.js';
import {getChannelAccess,replaceChannelAccess} from '../../services/channelsService.js';
import {api} from '../../services/api.js';
import Field from '../ui/Field.jsx';import Button from '../ui/Button.jsx';import Notice from '../ui/Notice.jsx';
import PermissionPills from './PermissionPills.jsx';
import Avatar from '../ui/Avatar.jsx';
import {permissionLabels} from '../../utils/permissionCatalog.js';
import './channelAccess.css';
import SaveBar from '../ui/SaveBar.jsx';
export default function ChannelAccessForm({canal,version,onSaved,onCancel,onReload,onUnavailable}){
 const [config,setConfig]=useState(null),[members,setMembers]=useState([]),[grants,setGrants]=useState([]),[global,setGlobal]=useState([]),[target,setTarget]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[stale,setStale]=useState(false),[silenced,setSilenced]=useState([]),[attempt,setAttempt]=useState(0);const pending=useRef(false),initial=useRef(version),alive=useRef(true),socket=useSocket();
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{let active=true;Promise.all([getChannelAccess(canal.id),canal.privado?getCommunityMembers(canal.idComunidad):Promise.resolve({items:[]}),canal.privado&&canal.tipo==='VOZ'?api.get(`/channels/${canal.id}/members/management`):Promise.resolve({items:[]})]).then(([{acceso},{items},managed])=>{if(!active)return;setConfig(acceso);setMembers(items);setGlobal((acceso.permisosGlobales??[]).filter(p=>p!=='VER'&&p!=='BANEAR'));setGrants(acceso.habilitaciones??[]);setSilenced((managed.items??[]).filter(m=>m.silenciado).map(m=>m.usuario.id));}).catch(e=>{if(active){setError(e.message);if([403,404].includes(e.status))onUnavailable?.();}});return()=>{active=false;};},[canal.id,canal.idComunidad,canal.privado,canal.tipo,attempt]);
 useEffect(()=>{if(initial.current!==version&&!pending.current)setStale(true);},[version,busy]);
 useEffect(()=>{const invalidate=({idComunidad})=>{if(idComunidad===canal.idComunidad&&!pending.current)setStale(true);};const events=['community:member-left','community:member-updated','community:role-updated','channel:requests-changed'];events.forEach(e=>socket?.on(e,invalidate));return()=>events.forEach(e=>socket?.off(e,invalidate));},[socket,canal.idComunidad]);
 const normalized=list=>JSON.stringify(list.map(g=>({id:g.usuario.id,p:[...g.permisos].sort()})).sort((a,b)=>a.id-b.id));
 const changed=config&&([...global].sort().join()!==(config.permisosGlobales??[]).filter(p=>!['VER','BANEAR'].includes(p)).sort().join()||normalized(grants)!==normalized(config.habilitaciones??[]));
 const {guard,markSaved}=useUnsavedChanges(Boolean(changed),'Permisos',JSON.stringify([global,grants]));
 async function submit(e){e.preventDefault();if(pending.current||stale||!config)return;pending.current=true;setBusy(true);setError('');try{await replaceChannelAccess(canal.id,canal.privado?{privado:true,habilitaciones:grants.map(g=>({idUsuario:g.usuario.id,permisos:['VER',...g.permisos.filter(p=>p!=='VER'&&p!=='BANEAR')]}))}:{privado:false,permisosGlobales:global.filter(p=>p!=='VER'&&p!=='BANEAR')});if(alive.current){markSaved();onSaved?.();}}catch(e){if(alive.current){setError(e.message);if(e.status===409||e.code==='MEMBER_NOT_FOUND')setStale(true);}}finally{pending.current=false;if(alive.current)setBusy(false);}}
 const formId=`acceso-form-${canal.id}`;
 return <form id={formId} className="cpa" onSubmit={submit} aria-busy={busy}>
 {stale&&<Notice tone="conflicto" title="La configuración cambió" actionLabel="Recargar formulario" onAction={()=>guard(onReload)}/>}{error&&<Notice title={error} actionLabel={!config?"Reintentar permisos":undefined} onAction={()=>setAttempt(n=>n+1)}/>}
 {config&&<fieldset className="cpa-fields" disabled={busy||stale}>{!canal.privado?<section className="set-card"><header className="set-head"><h2>Permisos para todos</h2></header><PermissionPills tipo={canal.tipo} value={global} onChange={setGlobal}/></section>:<>
 <section className="set-card"><header className="set-head"><h2>Con acceso</h2></header>
 {grants.length===0&&<p className="set-empty">Nadie tiene acceso todavía.</p>}
 {grants.length>0&&<ul className="cs-list">{grants.map(g=><li className="cs-item channel-admission" key={g.usuario.id}><div className="cs-row"><Avatar idUsuario={g.usuario.id} nombre={g.usuario.nombreVisible} foto={g.usuario.fotoUrl} color={g.usuario.colorAvatar} size={36}/><span className="cs-row-text"><b>{g.usuario.nombreVisible}</b><small>@{g.usuario.nombreUsuario}</small></span><span className="cs-row-actions">{canal.tipo==='VOZ'&&<Button size="sm" variant="secundario" onClick={async()=>{try{const value=!silenced.includes(g.usuario.id);await api.post(`/channels/${canal.id}/members/${g.usuario.id}/silence`,{silenciado:value});setSilenced(old=>value?[...old,g.usuario.id]:old.filter(id=>id!==g.usuario.id));}catch(e){setError(e.message);}}}>{silenced.includes(g.usuario.id)?'Levantar silencio':'Silenciar'}</Button>}<button type="button" className="li-quiet cm-ban pr" onClick={()=>setGrants(old=>old.filter(row=>row.usuario.id!==g.usuario.id))}>Retirar acceso</button></span></div><PermissionPills tipo={canal.tipo} label={g.usuario.nombreVisible} value={g.permisos} onChange={permisos=>setGrants(old=>old.map(row=>row.usuario.id===g.usuario.id?{...row,permisos}:row))}/></li>)}</ul>}
 </section>
 <section className="set-card"><header className="set-head"><h2>Habilitar a alguien más</h2></header><div className="cs-add"><Field as="select" label="Integrante a habilitar" value={target} onChange={e=>setTarget(e.target.value)}><option value="">Elegir integrante</option>{members.filter(m=>!['ADMIN','PROPIETARIO'].includes(m.rol)&&!grants.some(g=>g.usuario.id===m.usuario.id)).map(m=><option key={m.usuario.id} value={m.usuario.id}>{m.usuario.nombreVisible}</option>)}</Field><Button variant="secundario" disabled={!target||grants.length>=50} onClick={()=>{const m=members.find(m=>String(m.usuario.id)===target);if(m)setGrants(old=>[...old,{usuario:m.usuario,permisos:canal.tipo==='TEXTO'?['VER','ESCRIBIR']:['VER','HABLAR']}]);setTarget('');}}>Agregar integrante</Button></div></section>
 </>}</fieldset>}
 {config&&<SaveBar dirty={Boolean(changed)} busy={busy} disabled={stale} form={formId} saveLabel="Guardar permisos" onDiscard={()=>{setGlobal((config.permisosGlobales??[]).filter(p=>!['VER','BANEAR'].includes(p)));setGrants(config.habilitaciones??[]);setError('');}}/>}</form>;
}
