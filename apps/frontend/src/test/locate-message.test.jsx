import {act,render,screen,waitFor,within} from '@testing-library/react';
import {afterEach,expect,test,vi} from 'vitest';
import {MessageInteractionContext,useMessageInteractions} from '../components/chat/MessageInteractions.jsx';
import AttachmentAlbum from '../components/chat/AttachmentAlbum.jsx';
import ChatMessage from '../components/chat/ChatMessage.jsx';
import {MediaGalleryProvider} from '../components/chat/MediaGallery.jsx';
import {groupAttachmentMessages} from '../utils/attachmentAlbums.js';
import * as toasts from '../components/shell/systemToastsStore.js';

const grupo='4b1f7f0e-9a51-4d1e-8f43-5b0a3c2d1e10';
const foto=(id)=>({id,idAutor:1,idCanal:9,contenido:'Archivo adjunto',fechaCreacion:'2026-12-01T12:00:00Z',adjunto:{id,nombre:`foto${id}.png`,tipo:'image/png'},grupoAdjuntos:{id:grupo,total:6}});
const texto={id:20,idAutor:1,idCanal:9,contenido:'Hola',fechaCreacion:'2026-12-01T12:05:00Z'};

function Chat({messages}){
 const c=useMessageInteractions({id:9,event:'channel-message:interact',action:vi.fn(),messages,usuario:{id:1},connected:false,canWrite:true,canPin:false,inputId:'x',hasOlder:false,loadingOlder:false});
 return <MessageInteractionContext.Provider value={c}><MediaGalleryProvider messages={messages}><ul>{groupAttachmentMessages(messages).map(m=>m.album?<AttachmentAlbum key={m.id} messages={m.album} own first/>:<ChatMessage key={m.id} mensaje={m} own first connected={false}/>)}</ul></MediaGalleryProvider></MessageInteractionContext.Provider>;
}
const ir=(id)=>act(()=>{window.dispatchEvent(new CustomEvent('dialo:locate-message',{detail:{tipo:'canal',id:9,mensaje:{id}}}));});
afterEach(()=>vi.restoreAllMocks());

test('ir a un archivo compartido que quedo detras del +N de un album no avisa que no se encontro', async () => {
 const aviso=vi.spyOn(toasts,'avisar');
 const messages=[...Array.from({length:6},(_,i)=>foto(i+1)),texto];
 render(<Chat messages={messages}/>);
 await ir(6);
 expect(aviso).not.toHaveBeenCalled();
 const album=screen.getByRole('group',{name:'Álbum de 6 recursos'});
 const celdas=album.querySelectorAll('.album-cell');
 await waitFor(()=>expect(celdas[celdas.length-1]).toHaveClass('message-located'));
});

test('ir a un archivo visible lo resalta y un mensaje que no esta si avisa', async () => {
 const aviso=vi.spyOn(toasts,'avisar');
 const messages=[...Array.from({length:6},(_,i)=>foto(i+1)),texto];
 render(<Chat messages={messages}/>);
 await ir(2);
 expect(aviso).not.toHaveBeenCalled();
 await waitFor(()=>expect(within(screen.getByRole('group',{name:'Álbum de 6 recursos'})).getByRole('button',{name:'Abrir foto2.png'}).parentElement).toHaveClass('message-located'));
 await ir(999);
 expect(aviso).toHaveBeenCalledWith(expect.objectContaining({tipo:'error'}));
});
