import {useContext,useEffect,useRef,useState} from 'react';
import {MessageInteractionContext} from './MessageInteractions.jsx';
import {api} from '../../services/api.js';
import Dialog from '../ui/Dialog.jsx';
import Button from '../ui/Button.jsx';
import {avisar} from '../shell/systemToastsStore.js';
export function PollCard({message}){const c=useContext(MessageInteractionContext),poll=message.encuesta,[busy,setBusy]=useState(false);if(!poll)return null;const mine=poll.votos.filter(v=>v.idUsuario===c?.usuario?.id).map(v=>v.opcion),total=new Set(poll.votos.map(v=>v.idUsuario)).size;async function vote(index){setBusy(true);try{const opciones=mine.includes(index)?mine.filter(v=>v!==index):poll.multiple?[...mine,index]:[index];const r=await api.post(`/features/polls/${message.id}/vote`,{opciones});c?.accept(r.mensaje);}catch(e){avisar({tipo:'error',texto:e.message});}finally{setBusy(false);}}return <div className="poll-card" aria-label="Encuesta"><small>{poll.multiple?'Elegí una o más opciones':'Elegí una opción'}{poll.cerrada?' · Cerrada':''}</small>{poll.opciones.map((text,i)=>{const count=poll.votos.filter(v=>v.opcion===i).length;return <button type="button" key={i} disabled={busy||poll.cerrada||!c?.canWrite||!c?.connected} aria-pressed={mine.includes(i)} onClick={()=>vote(i)} style={{'--vote':`${total?count/total*100:0}%`}}><span>{text}</span><b>{count}</b></button>;})}<small>{total} {total===1?'votante':'votantes'}</small>{!poll.cerrada&&(c?.canPin||(message.idAutor??message.autor?.id)===c?.usuario?.id)&&<Button variant="secundario" size="sm" disabled={busy} onClick={async()=>{try{const r=await api.post(`/features/polls/${message.id}/close`,{});c.accept(r.mensaje);}catch(e){avisar({tipo:'error',texto:e.message});}}}>Cerrar encuesta</Button>}</div>;}
export default function ChatExtras() {
  const c = useContext(MessageInteractionContext);
  const [poll, setPoll] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multiple, setMultiple] = useState(false);
  const [busy, setBusy] = useState(false);
  const returnFocusRef = useRef(null);

  useEffect(() => {
    const open = (event) => {
      returnFocusRef.current = event.detail ?? null;
      setPoll(true);
    };
    window.addEventListener('dialo:poll', open);
    return () => window.removeEventListener('dialo:poll', open);
  }, []);

  if (!c) return null;

  async function publish(event) {
    event.preventDefault();
    if (busy || !c.canWrite || !c.connected) return;
    setBusy(true);
    try {
      await c.sendFeature({
        contenido: question,
        encuesta: { opciones: options, multiple },
        idEnvio: crypto.randomUUID(),
      });
      setPoll(false);
      setQuestion('');
      setOptions(['', '']);
    } catch (error) {
      avisar({ tipo: 'error', texto: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={poll}
      label="Crear encuesta"
      className="feature-dialog poll-dialog"
      returnFocusRef={returnFocusRef}
      onClose={busy ? undefined : () => setPoll(false)}
    >
      <h2>Crear encuesta</h2>
      <form onSubmit={publish} aria-busy={busy || undefined}>
        <div className="poll-fields">
          <label>
            Pregunta
            <textarea required maxLength={2000} value={question} onChange={(e) => setQuestion(e.target.value)} />
          </label>
          {options.map((option, index) => (
            <label key={index}>
              Opción {index + 1}
              <input
                required
                maxLength={100}
                value={option}
                onChange={(e) => setOptions((current) => current.map((value, i) => i === index ? e.target.value : value))}
              />
            </label>
          ))}
          {options.length < 10 && (
            <Button variant="secundario" onClick={() => setOptions((current) => [...current, ''])}>
              Agregar opción
            </Button>
          )}
          <label className="poll-multiple">
            <input type="checkbox" checked={multiple} onChange={(e) => setMultiple(e.target.checked)} />
            Permitir varias respuestas
          </label>
        </div>
        <div className="feature-actions">
          <Button variant="secundario" disabled={busy} onClick={() => setPoll(false)}>Cancelar</Button>
          <Button type="submit" loading={busy} disabled={busy || !c.canWrite || !c.connected}>Publicar encuesta</Button>
        </div>
      </form>
    </Dialog>
  );
}
