import {MessageReactions} from './MessageInteractions.jsx';
import MessageBubble from './MessageBubble.jsx';
import Avatar from '../ui/Avatar.jsx';
import Icon from '../ui/Icon.jsx';
import {API_URL} from '../../constants/api.js';
import {useMediaGallery} from './MediaGallery.jsx';
import './attachmentCard.css';
export default function AttachmentAlbum({messages,own,first,autor}){
 const gallery=useMediaGallery(),visible=messages.slice(0,4),remaining=messages.length>4?messages.length-3:0;
 const captions=messages.filter(m=>m.contenido&&m.contenido!=='Archivo adjunto');
 // data-album-ids: los recursos que quedan detras del +N tambien se pueden ubicar.
 return <li data-album-ids={messages.map(m=>m.id).join(' ')} className={`msg attachment-album-message ${first ? "msg-group-start" : "msg-continuation"} ${own?'msg-right':''} ${autor&&!own?'msg-author':''}`}>
 {autor&&!own&&(first?<Avatar idUsuario={autor.id} nombre={autor.nombreVisible} foto={autor.fotoUrl} color={autor.colorAvatar} size={38} className="msg-av"/>:<span className="msg-av-gap"/>)}
 <div className="msg-col"><MessageBubble message={messages[0]} own={own} first={first} author={autor} albumSize={messages.length}>
 <div className="attachment-album" role="group" aria-label={`Álbum de ${messages.length} recursos`}>
 <div className="attachment-album-grid">{visible.map((message,i)=>{const f=message.adjunto,href=`${API_URL}/files/${f.id}`,image=f.tipo?.startsWith('image/'),video=f.tipo?.startsWith('video/'),audio=f.tipo?.startsWith('audio/');return <div className="album-cell" data-message-id={message.id} tabIndex={-1} key={message.id}><button type="button" className="album-tile" aria-label={i===3&&remaining?`Abrir ${remaining} recursos restantes`:`Abrir ${f.nombre}`} onClick={e=>gallery?.open(f,e.currentTarget)}>
 {image?<img src={href} alt="" loading="lazy"/>:video?<><video src={href} muted playsInline preload="metadata"/><span className="album-video"><Icon name="camara" size={20}/></span></>:<span className="album-document"><Icon name={audio?'microfono':'subir'} size={24}/><b>{audio?'Audio':'PDF'}</b></span>}
 {i===3&&remaining>0&&<span className="album-more" aria-hidden="true">+{remaining}</span>}
 </button><MessageReactions message={message}/></div>;})}</div>
 {captions.map(m=><p className="album-caption" key={m.id}>{m.contenido}</p>)}
 </div></MessageBubble></div></li>;
}
