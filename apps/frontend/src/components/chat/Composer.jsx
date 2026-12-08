import ChatExtras from './ChatExtras.jsx';
import VoiceRecorder from './VoiceRecorder.jsx';
import {ReplyComposer} from './MessageInteractions.jsx';
import SharedFiles from './SharedFiles.jsx';
import Icon, {Spinner} from '../ui/Icon.jsx';
import { useRefraction } from '../ui/Refraction.jsx';
import { useLayoutEffect, useRef } from 'react';
import './composer.css';

export default function Composer({ value, onChange, onSend, sending=false, placeholder, label, disabled, canSend, sendLabel = 'Enviar mensaje', id,attachment }) {
  const [ref, filtro] = useRefraction({ scale: 24, backdrop: 'blur(8px) saturate(1.8) brightness(1.06)' });
  const campo = useRef(null);
  useLayoutEffect(() => { const el = campo.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 120)}px`; el.style.overflowY = el.scrollHeight > 120 ? 'auto' : 'hidden'; }, [value]);
  return (
    <><ChatExtras/><ReplyComposer/><form ref={ref} className="lg composer-bar" onSubmit={(e) => { e.preventDefault(); onSend(); }}
      onMouseDown={(e) => {
        // El campo es de una linea y la barra es mas alta: tocar el espacio vacio tambien tiene que dejar escribir.
        const el = campo.current;
        if (!el || el.disabled || e.target.closest('textarea,button,input,a,label,[role="menu"],.voice-recording')) return;
        e.preventDefault();
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }}>
      {attachment&&<><SharedFiles {...attachment} canWrite={!disabled}/><VoiceRecorder {...attachment} disabled={disabled||sending}/></>}
      <textarea
        ref={campo}
        id={id}
        rows={1}
        enterKeyHint="enter"
        maxLength={2000}
        aria-label={label}
        placeholder={placeholder}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          const usesTouch = window.matchMedia?.('(pointer: coarse) and (hover: none)').matches;
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !usesTouch) {
            e.preventDefault();
            onSend();
          }
        }}
      />
      <button type="submit" className="ib pr lg dk" aria-label={sendLabel} disabled={!canSend} aria-busy={sending||undefined}>
        {sending?<Spinner size={19}/>:<Icon name="enviar" size={19} stroke={2.4} />}
      </button>
      {sending&&<span className="sr-only" role="status">Enviando mensaje…</span>}
      {filtro}
    </form></>
  );
}
