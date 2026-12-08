import {act,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router';
import {beforeEach,expect,test,vi} from 'vitest';
import {useState} from 'react';
const mock=vi.hoisted(()=>({get:vi.fn(),post:vi.fn(),put:vi.fn(),patch:vi.fn(),upload:vi.fn()}));
vi.mock('../services/api.js',()=>({api:mock}));
import SharedFiles from '../components/chat/SharedFiles.jsx';
import ConversationRow from '../components/shell/ConversationRow.jsx';
import ChatRowMenu from '../components/shell/ChatRowMenu.jsx';
import BlockedUsers from '../components/BlockedUsers.jsx';
import AdministrationLog from '../components/communities/AdministrationLog.jsx';
import AudioMessage from '../components/chat/AudioMessage.jsx';
beforeEach(()=>{vi.clearAllMocks();mock.get.mockResolvedValue({items:[]});mock.put.mockResolvedValue({ok:true});mock.patch.mockResolvedValue({ok:true});Object.defineProperty(URL,'createObjectURL',{configurable:true,value:vi.fn(()=>'blob:media')});Object.defineProperty(URL,'revokeObjectURL',{configurable:true,value:vi.fn()});});
test('clic en el fondo y Escape conservan los recursos y el texto seleccionados',()=>{render(<SharedFiles tipo="conversacion" id={7}/>);fireEvent.click(screen.getByRole('button',{name:'Adjuntar recurso'}));fireEvent.click(screen.getByRole('menuitem',{name:/Fotos y videos/}));fireEvent.change(screen.getByLabelText('Seleccionar archivo adjunto'),{target:{files:[new File(['image'],'image.png',{type:'image/png'})]}});const dialog=screen.getByRole('dialog',{name:'Vista previa del adjunto'});fireEvent.change(within(dialog).getByRole('textbox'),{target:{value:'Texto pendiente'}});fireEvent.click(dialog);fireEvent(dialog,new Event('cancel',{bubbles:true,cancelable:true}));expect(dialog).toHaveAttribute('open');expect(within(dialog).getByRole('textbox')).toHaveValue('Texto pendiente');expect(within(dialog).getByRole('img',{name:'Vista previa antes de enviar'})).toBeInTheDocument();expect(mock.post).not.toHaveBeenCalled();});
test('la fila conserva foto, contador e identificación de silencio',()=>{render(<MemoryRouter><ConversationRow to="/conversaciones/7" nombre="Dani" foto="/foto.png" muted badge={3} preview="Hola" time="12:30"/></MemoryRouter>);expect(screen.getByLabelText('Notificaciones silenciadas')).toBeInTheDocument();expect(screen.getByLabelText('3 mensajes nuevos')).toBeInTheDocument();expect(document.querySelector('.side-avatar-slot img')).toHaveAttribute('src','/foto.png');});
test('un chat silenciado ofrece reactivar y no una lista de silencios contradictorios',()=>{const mute=vi.fn();render(<ChatRowMenu name="Dani" open muted onClose={()=>{}} onMute={mute} onToggle={()=>{}}/>);fireEvent.click(screen.getByRole('menuitem',{name:/Reactivar notificaciones/}));expect(mute).toHaveBeenCalledWith('0');expect(screen.queryByRole('menuitem',{name:'Silenciar notificaciones'})).not.toBeInTheDocument();});
test('silenciar pide duración dentro del mismo menú',()=>{const mute=vi.fn();render(<ChatRowMenu name="Dani" open onClose={()=>{}} onMute={mute} onToggle={()=>{}}/>);fireEvent.click(screen.getByRole('menuitem',{name:'Silenciar notificaciones'}));fireEvent.click(screen.getByRole('menuitem',{name:'1 hora'}));expect(mute).toHaveBeenCalledWith('60');});
test('bloqueados muestra únicamente la lista propia y permite desbloquear explícitamente',async()=>{mock.get.mockResolvedValue({items:[{usuario:{id:2,nombreVisible:'Dani',nombreUsuario:'dani'}}]});render(<BlockedUsers/>);fireEvent.click(await screen.findByRole('button',{name:'Desbloquear'}));const dialog=screen.getByRole('dialog',{name:'¿Desbloquear a Dani?'});expect(dialog).toHaveTextContent('La amistad no se restablece automáticamente.');fireEvent.click(within(dialog).getByRole('button',{name:'Desbloquear'}));await waitFor(()=>expect(mock.put).toHaveBeenCalledWith('/features/people/2/block',{bloqueado:false}));await screen.findByText('No tenés usuarios bloqueados.');});
test('registro administrativo separa actividad y reportes y actualiza una resolución',async()=>{mock.get.mockImplementation(async path=>path.endsWith('/audit')?{items:[{id:1,actor:'Ana',accion:'Se actualizó: permisos',fecha:'2026-11-22T12:00:00Z'}]}:{items:[{id:3,objetivo:'Dani',estado:'PENDIENTE',motivo:'Revisar conducta',fecha:'2026-11-22T12:00:00Z'}]});render(<AdministrationLog id={4}/>);await screen.findByText('Se actualizó: permisos');expect(screen.queryByText('Revisar conducta')).not.toBeInTheDocument();fireEvent.click(screen.getByRole('tab',{name:/Reportes/}));fireEvent.click(screen.getByRole('button',{name:'Marcar resuelto'}));await waitFor(()=>expect(mock.patch).toHaveBeenCalledWith('/features/reports/3',{estado:'RESUELTO'}));});
test('audio integrado permite reproducción, avance y velocidad',async()=>{render(<AudioMessage file={{id:8}}/>);const audio=document.querySelector('audio');audio.play=vi.fn(async()=>fireEvent.play(audio));audio.pause=vi.fn(()=>fireEvent.pause(audio));Object.defineProperty(audio,'duration',{configurable:true,value:60});fireEvent.loadedMetadata(audio);fireEvent.click(screen.getByRole('button',{name:'Reproducir audio'}));await screen.findByRole('button',{name:'Pausar audio'});fireEvent.change(screen.getByRole('slider',{name:'Posición del audio'}),{target:{value:'20'}});expect(audio.currentTime).toBe(20);fireEvent.click(screen.getByRole('button',{name:'Velocidad de audio 1x'}));expect(audio.playbackRate).toBe(1.5);fireEvent.click(screen.getByRole('button',{name:'Pausar audio'}));expect(audio.pause).toHaveBeenCalled();});

test('un audio con duración fraccionaria empieza vacío, termina al 100% y vuelve a cero al repetir', async () => {
  const { container } = render(<AudioMessage file={{ id: 8 }} />);
  const audio = container.querySelector('audio');
  const bar = container.querySelector('.voice-timeline');
  const slider = screen.getByRole('slider', { name: 'Posición del audio' });
  Object.defineProperty(audio, 'duration', { configurable: true, value: 2.037 });
  fireEvent.loadedMetadata(audio);
  expect(bar.style.getPropertyValue('--voice-progress')).toBe('0%');
  expect(slider).toHaveAttribute('step', 'any');

  audio.currentTime = 1.1;
  fireEvent.timeUpdate(audio);
  expect(parseFloat(bar.style.getPropertyValue('--voice-progress'))).toBeGreaterThan(50);

  audio.currentTime = 2.01;
  fireEvent.ended(audio);
  expect(slider.value).toBe('2.037');
  expect(bar.style.getPropertyValue('--voice-progress')).toBe('100%');

  audio.play = vi.fn(async () => fireEvent.play(audio));
  fireEvent.click(screen.getByRole('button', { name: 'Reproducir audio' }));
  await screen.findByRole('button', { name: 'Pausar audio' });
  expect(audio.currentTime).toBe(0);
  expect(bar.style.getPropertyValue('--voice-progress')).toBe('0%');
});

test('un audio grabado sin duración usa el final reproducido cuando el navegador informa Infinity', () => {
  const { container } = render(<AudioMessage file={{ id: 9 }} />);
  const audio = container.querySelector('audio');
  const slider = screen.getByRole('slider', { name: 'Posición del audio' });
  Object.defineProperty(audio, 'duration', { configurable: true, value: Infinity });
  fireEvent.loadedMetadata(audio);
  expect(slider).toBeDisabled();
  audio.currentTime = 2.75;
  fireEvent.timeUpdate(audio);
  expect(screen.getByText('0:02')).toBeInTheDocument();
  fireEvent.ended(audio);
  expect(slider).toBeEnabled();
  expect(slider).toHaveAttribute('max', '2.75');
  expect(container.querySelector('.voice-timeline').style.getPropertyValue('--voice-progress')).toBe('100%');
});
