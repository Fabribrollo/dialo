import { useCallScene } from '../../context/CallOriginContext.jsx';
import { usePrivateCall } from '../../context/PrivateCallContext.jsx';
import { useState } from 'react';
import CallRing from '../ui/CallRing.jsx';
import CallSurface from '../ui/CallSurface.jsx';
import Icon from '../ui/Icon.jsx';
import CallStage from './CallStage.jsx';
import CallBar from './CallBar.jsx';
import RemotePlayBanner from './RemotePlayBanner.jsx';
import RemotePlayPanel, { SelectorVentanas } from './RemotePlayPanel.jsx';
import RemotePlayStats from './RemotePlayStats.jsx';
import { CameraButton, FullscreenButton, MicrophoneButton, ScreenButton } from './CallPanel.jsx';
import './privateCallScene.css';

export default function PrivateCallScene({ idConversacion }) {
  const c = usePrivateCall();
  const visible = Boolean(c?.active && c.call?.idConversacion === idConversacion && !(c.incoming && c.call.estado === 'LLAMANDO'));
  useCallScene(`/conversaciones/${idConversacion}`, visible);
  const [panelJuego, setPanelJuego] = useState(false);
  const [selectorJuego, setSelectorJuego] = useState(false);
  const [chatEnLlamada, setChatEnLlamada] = useState(null);
  if (!visible) return null;
  const mostrandoChat = chatEnLlamada === c.call.id;
  const { juego, invitado } = c;
  const video = c.call.video;
  const rolJuego = juego.puedeHostear && juego.estado !== 'inactivo' ? 'host' : invitado.estado !== 'inactivo' ? 'invitado' : null;
  const llamando = c.call.estado === 'LLAMANDO';
  const estado = c.acceptedElsewhere ? 'En otro dispositivo' : llamando ? (video ? 'Videollamando…' : 'Llamando…') : 'Conectando…';
  const cortar = (
    <button type="button" className="pr pcs-end" disabled={c.busy} onClick={() => c.end()}>
      <Icon name="colgar" size={22} />{llamando ? 'Cancelar' : 'Cortar'}
    </button>
  );
  const activarAudio = c.adapter?.audioBloqueado && (
    <button type="button" className="ib pr call-ctl call-ctl-dk pcs-unblock-audio" aria-label="Activar audio" onClick={c.adapter.activarAudio}>
      <Icon name="canalVoz" size={20} stroke={2.1} />
    </button>
  );
  const sceneClass = c.connected && (mostrandoChat ? 'pcs-on pcs-chat' : 'pcs-on');
  return (
    <CallSurface label="Llamada privada" className={`pcs ${sceneClass || ''}`}>
      {c.connected ? (
        <>
          <div className="pcs-mobile-header">
            {mostrandoChat ? (
              <CallBar title={c.other?.nombreVisible ?? 'Llamada privada'} status="En la llamada"
                desde={c.desde} backLabel="Ver llamada" onReturn={() => setChatEnLlamada(null)}
                busy={c.busy} onEnd={c.end} controls={<>{activarAudio}<MicrophoneButton call={c.adapter} /></>} />
            ) : <>
              <button type="button" className="pr pcs-chat-toggle" onClick={() => setChatEnLlamada(c.call.id)}>
                <Icon name="mensajes" size={18} stroke={2} />Ver chat
              </button>
            </>}
          </div>
          <RemotePlayBanner invitado={invitado} nombreOtro={c.other?.nombreVisible ?? 'Tu amigo'} />
          <CallStage personas={c.people} />
          {rolJuego && <RemotePlayStats room={c.room} identidadOtro={c.identidadOtro} rol={rolJuego} />}
          {panelJuego && juego.puedeHostear && juego.estado !== 'inactivo' && <RemotePlayPanel juego={juego} nombreOtro={c.other?.nombreVisible ?? 'Tu amigo'} onCerrar={() => setPanelJuego(false)} onCambiarVentana={() => setSelectorJuego(true)} />}
          {juego.puedeHostear && <SelectorVentanas open={selectorJuego} juego={juego} onCerrar={(transmitiendo) => { setSelectorJuego(false); if (transmitiendo) setPanelJuego(true); }} />}
          <div className="pcs-pill lg dk">
            {activarAudio}
            <MicrophoneButton call={c.adapter} dark />
            <CameraButton call={c.adapter} dark />
            {c.canShare && juego.estado === 'inactivo' && <ScreenButton call={c.adapter} dark />}
            {juego.puedeHostear && <button type="button" className={`ib pr call-ctl call-ctl-dk ${panelJuego || juego.estado !== 'inactivo' ? 'call-ctl-on' : ''}`} aria-label="Jugar" aria-pressed={panelJuego || selectorJuego} onClick={() => (juego.estado === 'inactivo' ? setSelectorJuego(true) : setPanelJuego((abierto) => !abierto))}><Icon name="play" size={20} stroke={2.1} /></button>}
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
