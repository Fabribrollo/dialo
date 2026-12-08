import { EventEmitter } from 'node:events';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import RemotePlayBanner from '../components/calls/RemotePlayBanner.jsx';
import RemotePlayPanel, { TransmisionChip } from '../components/calls/RemotePlayPanel.jsx';
import { codificarMensaje, decodificarMensaje, enviarJuego, escucharJuego, TAMANO_MAXIMO } from '../utils/gameProtocol.js';

const mock = vi.hoisted(() => ({ stream: null, receptor: vi.fn(), llamada: null }));

vi.mock('../hooks/useGameStream.js', () => ({ useGameStream: () => mock.stream }));
vi.mock('../hooks/useGamepadReceiver.js', () => ({
  useGamepadReceiver: (props) => {
    mock.receptor(props);
    return { recibiendo: false, descartados: 0 };
  },
}));
vi.mock('../context/PrivateCallContext.jsx', () => ({ usePrivateCall: () => mock.llamada }));
vi.mock('../context/CallOriginContext.jsx', () => ({ useCallScene: () => {} }));
vi.mock('../components/calls/CallStage.jsx', () => ({ default: () => null }));

const { useRemotePlayHost } = await import('../hooks/useRemotePlayHost.js');
const { default: PrivateCallScene } = await import('../components/calls/PrivateCallScene.jsx');

const bytes = (valor) => new TextEncoder().encode(typeof valor === 'string' ? valor : JSON.stringify(valor));
const OTRO = { identity: 'usuario-2' };

function crearRoom() {
  return Object.assign(new EventEmitter(), { localParticipant: { publishData: vi.fn(async () => {}) } });
}

describe('protocolo del juego', () => {
  test('acepta solo mensajes conocidos y bien formados', () => {
    expect(decodificarMensaje(bytes({ tipo: 'estado', estado: 'jugando', control: 'libre' }))).toEqual({ tipo: 'estado', estado: 'jugando', control: 'libre' });
    expect(decodificarMensaje(bytes({ tipo: 'unirme', gamepad: 'Xbox' }))).toEqual({ tipo: 'unirme', gamepad: 'Xbox' });
    expect(decodificarMensaje(bytes({ tipo: 'salir', extra: 1 }))).toEqual({ tipo: 'salir' });
    expect(decodificarMensaje(bytes({ tipo: 'estado', estado: 'volando', control: 'libre' }))).toBeNull();
    expect(decodificarMensaje(bytes({ tipo: 'unirme', gamepad: 'x'.repeat(65) }))).toBeNull();
    expect(decodificarMensaje(bytes({ tipo: 'borrar' }))).toBeNull();
    expect(decodificarMensaje(bytes('{roto'))).toBeNull();
    expect(decodificarMensaje(bytes([1, 2]))).toBeNull();
    expect(decodificarMensaje('texto')).toBeNull();
    expect(decodificarMensaje(bytes({ tipo: 'salir', relleno: 'x'.repeat(TAMANO_MAXIMO) }))).toBeNull();
    expect(() => codificarMensaje({ tipo: 'otro' })).toThrow();
  });

  test('solo escucha el tópico juego del otro participante y envía solo a él', () => {
    const room = crearRoom();
    const recibido = vi.fn();
    const quitar = escucharJuego(room, 'usuario-2', recibido);
    room.emit('dataReceived', bytes({ tipo: 'salir' }), OTRO, 0, 'juego');
    room.emit('dataReceived', bytes({ tipo: 'salir' }), { identity: 'usuario-9' }, 0, 'juego');
    room.emit('dataReceived', bytes({ tipo: 'salir' }), OTRO, 0, 'gamepad');
    expect(recibido).toHaveBeenCalledTimes(1);
    quitar();
    expect(room.listenerCount('dataReceived')).toBe(0);
    enviarJuego(room, 'usuario-2', { tipo: 'unirme' });
    const [enviado, opciones] = room.localParticipant.publishData.mock.calls[0];
    expect(decodificarMensaje(enviado)).toEqual({ tipo: 'unirme' });
    expect(opciones).toEqual({ reliable: true, topic: 'juego', destinationIdentities: ['usuario-2'] });
  });
});

describe('host', () => {
  let room;
  let pad;

  const ultimoEstado = () => {
    const llamadas = room.localParticipant.publishData.mock.calls;
    return decodificarMensaje(llamadas.at(-1)[0]);
  };
  const llegar = async (mensaje, participante = OTRO) => {
    await act(async () => room.emit('dataReceived', bytes(mensaje), participante, 0, 'juego'));
  };
  const montar = () => renderHook(() => useRemotePlayHost({ room, identidadOtro: 'usuario-2' }));

  beforeEach(() => {
    room = crearRoom();
    pad = { conectar: vi.fn(async () => {}), desconectar: vi.fn(async () => {}), actualizar: vi.fn() };
    window.dialoDesktop = { puedeHostear: true, pad };
    mock.receptor.mockClear();
    mock.stream = { transmitiendo: true, ventanas: [], cargarVentanas: vi.fn(), empezar: vi.fn(async () => true), cortar: vi.fn(), sinAudio: false, error: '' };
  });

  afterEach(() => {
    delete window.dialoDesktop;
  });

  test('unirme con control libre conecta el pad y pasa a jugando', async () => {
    const { result } = montar();
    expect(ultimoEstado()).toEqual({ tipo: 'estado', estado: 'transmitiendo', control: 'libre' });
    await llegar({ tipo: 'unirme', gamepad: 'Xbox Controller' });
    expect(pad.conectar).toHaveBeenCalled();
    expect(result.current.estado).toBe('jugando');
    expect(result.current.gamepadInvitado).toBe('Xbox Controller');
    expect(mock.receptor).toHaveBeenLastCalledWith({ room, identidadInvitado: 'usuario-2', activo: true });
    expect(ultimoEstado()).toMatchObject({ estado: 'jugando', control: 'libre' });
  });

  test('ignora unirme de otro participante', async () => {
    const { result } = montar();
    await llegar({ tipo: 'unirme' }, { identity: 'usuario-9' });
    expect(pad.conectar).not.toHaveBeenCalled();
    expect(result.current.estado).toBe('transmitiendo');
  });

  test('pausar y reanudar apagan y prenden el receptor', async () => {
    const { result } = montar();
    await llegar({ tipo: 'unirme' });
    act(() => result.current.pausar());
    expect(result.current.estado).toBe('pausado');
    expect(mock.receptor).toHaveBeenLastCalledWith(expect.objectContaining({ activo: false }));
    expect(ultimoEstado()).toMatchObject({ estado: 'pausado' });
    act(() => result.current.reanudar());
    expect(result.current.estado).toBe('jugando');
  });

  test('quitar control desconecta el pad y no deja volver a unirse hasta devolverlo', async () => {
    const { result } = montar();
    await llegar({ tipo: 'unirme' });
    act(() => result.current.quitarControl());
    expect(pad.desconectar).toHaveBeenCalled();
    expect(result.current.estado).toBe('transmitiendo');
    expect(ultimoEstado()).toMatchObject({ estado: 'transmitiendo', control: 'quitado' });
    pad.conectar.mockClear();
    await llegar({ tipo: 'unirme' });
    expect(pad.conectar).not.toHaveBeenCalled();
    act(() => result.current.devolverControl());
    await llegar({ tipo: 'unirme' });
    expect(result.current.estado).toBe('jugando');
  });

  test('salir desconecta el pad y vuelve a transmitiendo', async () => {
    const { result } = montar();
    await llegar({ tipo: 'unirme' });
    pad.desconectar.mockClear();
    await llegar({ tipo: 'salir' });
    expect(pad.desconectar).toHaveBeenCalled();
    expect(result.current.estado).toBe('transmitiendo');
  });

  test('al cortar la transmisión queda inactivo y desconecta el pad', async () => {
    const { result, rerender } = montar();
    await llegar({ tipo: 'unirme' });
    pad.desconectar.mockClear();
    mock.stream = { ...mock.stream, transmitiendo: false };
    rerender();
    expect(result.current.estado).toBe('inactivo');
    expect(pad.desconectar).toHaveBeenCalled();
    expect(ultimoEstado()).toMatchObject({ estado: 'inactivo', control: 'libre' });
    expect(result.current.dejarDeTransmitir).toBe(mock.stream.cortar);
  });

  test('sin ViGEmBus avisa y sigue transmitiendo', async () => {
    pad.conectar.mockRejectedValue(new Error('No se pudo conectar con ViGEmBus'));
    const { result } = montar();
    await llegar({ tipo: 'unirme' });
    expect(result.current.error).toBe('Falta el driver ViGEmBus para el control virtual');
    expect(result.current.estado).toBe('transmitiendo');
  });

  test('cambiar de ventana mientras juega no suelta al invitado', async () => {
    mock.stream.cambiar = vi.fn(async () => true);
    const { result } = montar();
    await llegar({ tipo: 'unirme' });
    pad.desconectar.mockClear();
    await act(() => result.current.transmitir({ id: 'window:2:0', nombre: 'Otro' }));
    expect(mock.stream.cambiar).toHaveBeenCalledWith('window:2:0');
    expect(mock.stream.empezar).not.toHaveBeenCalled();
    expect(result.current.estado).toBe('jugando');
    expect(result.current.ventana).toEqual({ id: 'window:2:0', nombre: 'Otro' });
    expect(pad.desconectar).not.toHaveBeenCalled();
  });

  test('reenvía el estado cuando el invitado entra a la sala', () => {
    montar();
    room.localParticipant.publishData.mockClear();
    act(() => room.emit('participantConnected', OTRO));
    expect(ultimoEstado()).toEqual({ tipo: 'estado', estado: 'transmitiendo', control: 'libre' });
  });
});

describe('aviso del invitado', () => {
  const invitado = (cambios) => ({ estado: 'transmitiendo', control: 'libre', unido: false, esperandoGamepad: false, gamepad: null, oculto: false, unirme: vi.fn(), salir: vi.fn(), ...cambios });

  test('muestra el texto de cada estado', () => {
    const { rerender, container } = render(<RemotePlayBanner invitado={invitado({ estado: 'inactivo' })} nombreOtro="Ana" />);
    expect(container).toBeEmptyDOMElement();
    const unirme = vi.fn();
    rerender(<RemotePlayBanner invitado={invitado({ unirme })} nombreOtro="Ana" />);
    expect(screen.getByText('Ana está transmitiendo un juego')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Unirme con mi gamepad' }));
    expect(unirme).toHaveBeenCalled();
    rerender(<RemotePlayBanner invitado={invitado({ esperandoGamepad: true })} nombreOtro="Ana" />);
    expect(screen.getByText('Apretá un botón de tu gamepad')).toBeInTheDocument();
    const salir = vi.fn();
    rerender(<RemotePlayBanner invitado={invitado({ estado: 'jugando', unido: true, gamepad: 'Xbox', salir })} nombreOtro="Ana" />);
    expect(screen.getByText('Jugador 2 · Xbox')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));
    expect(salir).toHaveBeenCalled();
    rerender(<RemotePlayBanner invitado={invitado({ estado: 'jugando', unido: true, oculto: true })} nombreOtro="Ana" />);
    expect(screen.getByText('Volvé a esta pestaña para seguir jugando')).toBeInTheDocument();
    rerender(<RemotePlayBanner invitado={invitado({ estado: 'pausado', unido: true })} nombreOtro="Ana" />);
    expect(screen.getByText('Ana pausó tu control')).toBeInTheDocument();
    rerender(<RemotePlayBanner invitado={invitado({ control: 'quitado' })} nombreOtro="Ana" />);
    expect(screen.getByText('Ana te sacó el control')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('botón Jugar', () => {
  beforeEach(() => {
    mock.stream = { transmitiendo: false, ventanas: [], cargarVentanas: vi.fn(async () => {}), empezar: vi.fn(), cortar: vi.fn(), sinAudio: false, error: '' };
    mock.llamada = {
      active: true, connected: true, incoming: false, busy: false, room: crearRoom(), identidadOtro: 'usuario-2',
      call: { idConversacion: 7, estado: 'ACEPTADA', video: false }, other: { nombreVisible: 'Ana' }, people: [], canShare: false,
      adapter: { estado: 'CONECTADO', microfono: true, camara: false, pantalla: false, alternarMicrofono: vi.fn(), alternarCamara: vi.fn(), alternarPantalla: vi.fn() },
      end: vi.fn(),
    };
  });

  afterEach(() => {
    delete window.dialoDesktop;
  });

  function Escena() {
    const juego = useRemotePlayHost({ room: mock.llamada.room, identidadOtro: 'usuario-2' });
    mock.llamada = { ...mock.llamada, juego, invitado: { estado: 'inactivo' } };
    return <PrivateCallScene idConversacion={7} />;
  }

  test('no aparece sin la app de escritorio', () => {
    render(<Escena />);
    expect(screen.queryByRole('button', { name: 'Jugar' })).toBeNull();
  });

  test('en la app de escritorio abre el selector de ventanas', () => {
    window.dialoDesktop = { puedeHostear: true, pad: { conectar: vi.fn(), desconectar: vi.fn(async () => {}), actualizar: vi.fn() } };
    render(<Escena />);
    fireEvent.click(screen.getByRole('button', { name: 'Jugar' }));
    expect(screen.getByText('Elegí la ventana del juego')).toBeInTheDocument();
    expect(mock.stream.cargarVentanas).toHaveBeenCalled();
    expect(screen.queryByText(/^Transmitiendo/)).toBeNull();
  });

  test('el chat de la llamada usa la barra compacta y permite volver al video', () => {
    render(<Escena />);
    expect(screen.queryByRole('complementary', { name: 'Llamada activa' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver chat' }));
    const bar = screen.getByRole('complementary', { name: 'Llamada activa' });
    expect(bar).toHaveTextContent('Ana');
    fireEvent.click(screen.getByRole('button', { name: 'Finalizar llamada' }));
    expect(mock.llamada.end).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Ver llamada' }));
    expect(screen.queryByRole('complementary', { name: 'Llamada activa' })).not.toBeInTheDocument();
  });

  test('mientras transmite la escena no muestra textos sobre la transmisión', () => {
    window.dialoDesktop = { puedeHostear: true, pad: { conectar: vi.fn(), desconectar: vi.fn(async () => {}), actualizar: vi.fn() } };
    mock.stream = { ...mock.stream, transmitiendo: true };
    render(<Escena />);
    expect(screen.queryByText(/Transmitiendo/)).toBeNull();
    expect(screen.queryByText(/^Llamada/)).toBeNull();
  });

  test('el panel muestra el juego, los jugadores y las acciones', () => {
    const juego = { puedeHostear: true, estado: 'jugando', control: 'libre', gamepadInvitado: 'Xbox', ventana: { nombre: 'Juego', miniatura: 'data:,' }, sinAudio: true, pausar: vi.fn(), quitarControl: vi.fn(), dejarDeTransmitir: vi.fn() };
    const cambiar = vi.fn();
    const { rerender } = render(<RemotePlayPanel juego={juego} nombreOtro="Ana" onCerrar={vi.fn()} onCambiarVentana={cambiar} />);
    expect(screen.getByText('Juego')).toBeInTheDocument();
    expect(screen.getByText('Sin audio')).toBeInTheDocument();
    expect(screen.getByText('Xbox')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar' }));
    expect(cambiar).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(juego.pausar).toHaveBeenCalled();
    rerender(<RemotePlayPanel juego={{ ...juego, estado: 'transmitiendo' }} nombreOtro="Ana" onCerrar={vi.fn()} onCambiarVentana={cambiar} />);
    expect(screen.getByText('Todavía no se unió')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull();
  });

  test('el panel deja elegir entre fluido y calidad', () => {
    const juego = { puedeHostear: true, estado: 'transmitiendo', control: 'libre', ventana: { nombre: 'Juego' }, calidad: 'fluido', elegirCalidad: vi.fn(), dejarDeTransmitir: vi.fn() };
    render(<RemotePlayPanel juego={juego} nombreOtro="Ana" onCerrar={vi.fn()} onCambiarVentana={vi.fn()} />);
    expect(screen.getByRole('radio', { name: /Fluido/ })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: /Calidad/ }));
    expect(juego.elegirCalidad).toHaveBeenCalledWith('calidad');
  });

  test('el aviso de la barra corta la transmisión', () => {
    const juego = { puedeHostear: true, estado: 'jugando', ventana: { nombre: 'Juego' }, dejarDeTransmitir: vi.fn() };
    render(<TransmisionChip juego={juego} />);
    expect(screen.getByText('Transmitiendo Juego')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Dejar de transmitir' }));
    expect(juego.dejarDeTransmitir).toHaveBeenCalled();
  });
});
