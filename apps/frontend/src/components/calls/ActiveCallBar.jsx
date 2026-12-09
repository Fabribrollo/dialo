import Icon from '../ui/Icon.jsx';
import {useCallOrigin} from '../../context/CallOriginContext.jsx';
import Notice from '../ui/Notice.jsx';
import {useLocation} from 'react-router';
import { useMobileLayout } from '../../hooks/useMobileLayout.js';
import { useNotificationsSummary } from '../shell/notificationsStore.js';
import {useCall} from '../../hooks/useCall.js';
import {usePrivateCall} from '../../context/PrivateCallContext.jsx';
import CallBar from './CallBar.jsx';
import {createPortal} from 'react-dom';
import {useCallBarSlot} from './CallBarSlot.jsx';
import {TransmisionChip} from './RemotePlayPanel.jsx';
import {useCommunities} from '../../context/CommunitiesContext.jsx';
import {CameraButton,MicrophoneButton,ScreenButton} from './CallPanel.jsx';
export default function ActiveCallBar(){
 const slot=useCallBarSlot(),mobile=useMobileLayout();
 return slot&&!mobile?createPortal(<Bar/>,slot):<Bar/>;
}
function Bar(){
 const call=useCall(),privateCall=usePrivateCall(),communities=useCommunities();const {pathname}=useLocation();const scene=useCallOrigin();const mobile = useMobileLayout();
 const { expanded, cerrar } = useNotificationsSummary();
 const activityCoversCall = mobile && expanded;
 const atOrigin = to => !activityCoversCall && (scene ? scene.origin === to : pathname === to);
 if(privateCall?.active){
  if(privateCall.incoming&&privateCall.call.estado==='LLAMANDO')return null;
  const to=`/conversaciones/${privateCall.call.idConversacion}`;if(atOrigin(to))return null;
  const adapter=privateCall.adapter;
  return <CallBar title={privateCall.other?.nombreVisible??'Llamada privada'} subtitle={privateCall.call.video?'Videollamada':'Llamada privada'} status={privateCall.connected?'En la llamada':'Conectando…'} desde={privateCall.desde} to={to} onReturn={activityCoversCall ? cerrar : undefined} backLabel="Volver al chat" onEnd={privateCall.end} busy={privateCall.busy} controls={privateCall.connected&&<><TransmisionChip juego={privateCall.juego}/>{adapter.audioBloqueado&&<button type="button" className="ib call-ctl call-ctl-dk" aria-label="Activar audio" onClick={adapter.activarAudio}><Icon name="canalVoz" size={20} stroke={2.1}/></button>}<MicrophoneButton call={adapter} dark/><CameraButton call={adapter} dark/>{adapter.pantalla&&<ScreenButton call={adapter} dark/>}</>}/>;
 }
 if(call?.canal&&call.estado==='ERROR'&&pathname!==`/comunidades/${call.canal.idComunidad}/canales/${call.canal.id}`)return <Notice title={call.error?.message??'Llamada interrumpida'}/>;
 if(!call?.canal||!['CONECTANDO','CONECTADO','RECONECTANDO','SALIENDO'].includes(call.estado))return null;
 const to=`/comunidades/${call.canal.idComunidad}/canales/${call.canal.id}`;if(atOrigin(to))return null;
 return <CallBar title={call.canal.nombre} subtitle={communities?.items?.find(c=>c.id===call.canal.idComunidad)?.nombre} status={call.estado==='CONECTADO'?(communities?.items?.find(c=>c.id===call.canal.idComunidad)?.nombre??'En la llamada'):'Conectando…'} desde={call.desde} to={to} onReturn={activityCoversCall ? cerrar : undefined} backLabel="Volver al canal" onEnd={call.salir} busy={call.estado==='SALIENDO'} controls={<>{call.misPermisos.includes('HABLAR')&&<MicrophoneButton call={call} dark/>}{(call.misPermisos.includes('CAMARA')||call.misPermisos.includes('TRANSMITIR'))&&<CameraButton call={call} dark/>}{call.pantalla&&<ScreenButton call={call} dark/>}</>}/>;
}
