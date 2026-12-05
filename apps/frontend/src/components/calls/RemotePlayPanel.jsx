import { useEffect, useState } from 'react';
import Button from '../ui/Button.jsx';
import Dialog from '../ui/Dialog.jsx';
import Icon from '../ui/Icon.jsx';
import './privateCallScene.css';

const CALIDADES = [['fluido', 'Fluido', '720p · 30 fps'], ['calidad', 'Calidad', '720p · 60 fps']];

function ContenidoSelector({ titulo, sub, accion, ventanas, cargar, elegir, error, onCerrar }) {
  const [elegida, setElegida] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const actualizar = async () => {
    setCargando(true);
    try {
      await cargar();
    } finally {
      setCargando(false);
    }
  };
  useEffect(() => {
    actualizar();
  }, []);
  const confirmar = async () => {
    setEnviando(true);
    const listo = await elegir(elegida);
    setEnviando(false);
    if (listo) onCerrar(true);
  };
  return (
    <>
      <h3>{titulo}</h3>
      {sub && <span className="dlg-sub">{sub}</span>}
      <div className="rp-grid">
        {ventanas.map((ventana) => (
          <button key={ventana.id} type="button" className={`rp-window ${elegida?.id === ventana.id ? 'rp-window-on' : ''}`} aria-pressed={elegida?.id === ventana.id} onClick={() => setElegida(ventana)}>
            <img src={ventana.miniatura} alt="" />
            <span>{ventana.nombre}</span>
          </button>
        ))}
      </div>
      {error && <p className="rp-error" role="alert">{error}</p>}
      <div className="dlg-actions">
        <Button variant="secundario" size="sm" onClick={actualizar} loading={cargando}><Icon name="reintentar" size={15} />Actualizar</Button>
        <Button variant="secundario" size="sm" onClick={() => onCerrar(false)}>Cancelar</Button>
        <Button size="sm" onClick={confirmar} disabled={!elegida} loading={enviando}>{accion}</Button>
      </div>
    </>
  );
}

export function SelectorVentanas({ open, juego, onCerrar }) {
  return (
    <Dialog open={open} onClose={() => onCerrar(false)} label="Elegí la ventana del juego" className="dlg-confirm rp-dialog">
      <ContenidoSelector titulo="Elegí la ventana del juego" sub="Usá el juego en modo ventana o ventana sin bordes." accion="Transmitir" ventanas={juego.ventanas} cargar={juego.cargarVentanas} elegir={juego.transmitir} error={juego.error} onCerrar={onCerrar} />
    </Dialog>
  );
}

export function SelectorPantalla({ open, onCerrar, onElegir }) {
  const [ventanas, setVentanas] = useState([]);
  const cargar = async () => setVentanas(await window.dialoDesktop.listarVentanas('pantalla'));
  const elegir = async (fuente) => {
    await window.dialoDesktop.elegirPantalla(fuente.id);
    onCerrar();
    await onElegir(fuente);
    return false;
  };
  return (
    <Dialog open={open} onClose={onCerrar} label="Elegí qué compartir" className="dlg-confirm rp-dialog">
      <ContenidoSelector titulo="Elegí qué compartir" accion="Compartir" ventanas={ventanas} cargar={cargar} elegir={elegir} onCerrar={onCerrar} />
    </Dialog>
  );
}

export function TransmisionChip({ juego }) {
  if (!juego?.puedeHostear || juego.estado === 'inactivo') return null;
  const nombre = juego.ventana?.nombre ?? 'juego';
  return (
    <span className="rp-chip">
      <span className="rp-chip-text" title={nombre}>Transmitiendo {nombre}</span>
      <button type="button" className="rp-chip-stop" aria-label="Dejar de transmitir" onClick={juego.dejarDeTransmitir}><Icon name="cerrar" size={14} /></button>
    </span>
  );
}

export default function RemotePlayPanel({ juego, nombreOtro, onCerrar, onCambiarVentana }) {
  const jugando = juego.estado === 'jugando' || juego.estado === 'pausado';
  const quitado = juego.control === 'quitado';
  const invitado = quitado ? 'Sin control' : juego.estado === 'pausado' ? 'En pausa' : jugando ? juego.gamepadInvitado ?? 'Jugando' : 'Todavía no se unió';
  return (
    <aside className="rp-panel" aria-label="Jugar juntos">
      <div className="rp-head">
        <strong>Jugar juntos</strong>
        <button type="button" className="ib rp-close" aria-label="Cerrar" onClick={onCerrar}><Icon name="cerrar" size={16} /></button>
      </div>
      <section className="rp-game" aria-label="Juego">
        {juego.ventana?.miniatura && <img src={juego.ventana.miniatura} alt="" />}
        <span className="rp-game-info">
          <span className="rp-value" title={juego.ventana?.nombre}>{juego.ventana?.nombre ?? 'Juego'}</span>
          {juego.sinAudio && <span className="rp-sub">Sin audio</span>}
        </span>
        <button type="button" className="rp-link" onClick={onCambiarVentana}>Cambiar</button>
      </section>
      {juego.elegirCalidad && (
        <div className="rp-quality" role="radiogroup" aria-label="Calidad de transmisión">
          {CALIDADES.map(([valor, nombre, detalle]) => (
            <button key={valor} type="button" role="radio" aria-checked={juego.calidad === valor} className={`rp-quality-opt ${juego.calidad === valor ? 'rp-quality-on' : ''}`} onClick={() => juego.elegirCalidad(valor)}>
              <span className="rp-value">{nombre}</span>
              <span className="rp-sub">{detalle}</span>
            </button>
          ))}
        </div>
      )}
      <ul className="rp-players">
        <li>
          <span className="rp-num rp-num-on" aria-hidden="true">1</span>
          <span className="rp-player"><span className="rp-value">Vos</span><span className="rp-sub">Host</span></span>
        </li>
        <li>
          <span className={`rp-num ${jugando && !quitado ? 'rp-num-on' : ''}`} aria-hidden="true">2</span>
          <span className="rp-player"><span className="rp-value">{nombreOtro}</span><span className="rp-sub">{invitado}</span></span>
        </li>
      </ul>
      <div className="rp-actions">
        {jugando && (
          <button type="button" className="rp-btn" onClick={juego.estado === 'jugando' ? juego.pausar : juego.reanudar}>
            <Icon name={juego.estado === 'jugando' ? 'pausa' : 'play'} size={15} />{juego.estado === 'jugando' ? 'Pausar' : 'Reanudar'}
          </button>
        )}
        <button type="button" className="rp-btn" onClick={quitado ? juego.devolverControl : juego.quitarControl}>{quitado ? 'Devolver control' : 'Quitar control'}</button>
      </div>
      <button type="button" className="rp-btn rp-btn-stop" onClick={juego.dejarDeTransmitir}>Dejar de transmitir</button>
      {juego.error && <p className="rp-error" role="alert">{juego.error}</p>}
    </aside>
  );
}
