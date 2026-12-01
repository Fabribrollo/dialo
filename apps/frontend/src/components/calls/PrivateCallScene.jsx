import { useCallScene } from '../../context/CallOriginContext.jsx';
import { usePrivateCall } from '../../context/PrivateCallContext.jsx';
import { useCallTime } from '../../hooks/useCallTime.js';
import CallRing from '../ui/CallRing.jsx';
import CallSurface from '../ui/CallSurface.jsx';
import Icon from '../ui/Icon.jsx';
import CallStage from './CallStage.jsx';
import { CameraButton, FullscreenButton, MicrophoneButton, ScreenButton } from './CallPanel.jsx';
import './privateCallScene.css';

export default function PrivateCallScene({ idConversacion }) {
  const c = usePrivateCall();
  const visible = Boolean(c?.active && c.call?.idConversacion === idConversacion && !(c.incoming && c.call.estado === 'LLAMANDO'));
  useCallScene(`/conversaciones/${idConversacion}`, visible);
  const tiempo = useCallTime(c?.desde);
  if (!visible) return null;
  const video = c.call.video;
  const llamando = c.call.estado === 'LLAMANDO';
  const estado = c.acceptedElsewhere ? 'En otro dispositivo' : llamando ? (video ? 'Videollamando…' : 'Llamando…') : 'Conectando…';
  const cortar = (
    <button type="button" className="pr pcs-end" disabled={c.busy} onClick={() => c.end()}>
      <Icon name="colgar" size={22} />{llamando ? 'Cancelar' : 'Cortar'}
    </button>
  );
  return (
    <CallSurface label="Llamada privada" className={`pcs ${c.connected ? 'pcs-on' : ''}`}>
      {c.connected ? (
        <>
          <span className="pcs-chip"><span className="pcs-dot" aria-hidden="true" />{video ? 'Videollamada' : 'Llamada'}{tiempo && ` · ${tiempo}`}</span>
          <CallStage personas={c.people} onStopShare={c.adapter.alternarPantalla} />
          <div className="pcs-pill lg dk">
            {c.adapter.audioBloqueado && <button type="button" className="ib pr call-ctl call-ctl-dk" aria-label="Activar audio" onClick={c.adapter.activarAudio}><Icon name="canalVoz" size={18} /></button>}
            <MicrophoneButton call={c.adapter} dark />
            <CameraButton call={c.adapter} dark />
            {c.canShare && <ScreenButton call={c.adapter} dark />}
            <FullscreenButton />
            <span className="pcs-sep" aria-hidden="true" />
            {cortar}
          </div>
        </>
      ) : (
        <div className="pcs-ring">
          <CallRing nombre={c.other?.nombreVisible} foto={c.other?.fotoUrl} size={110} ringing={llamando} />
          <strong className="dsp pcs-name">{c.other?.nombreVisible}</strong>
          <span className="pcs-state" role="status">{estado}</span>
          {cortar}
        </div>
      )}
    </CallSurface>
  );
}
