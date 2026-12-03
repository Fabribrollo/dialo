export const TOPICO_JUEGO = 'juego';
export const TAMANO_MAXIMO = 256;
export const ESTADOS = ['inactivo', 'transmitiendo', 'jugando', 'pausado'];
export const CONTROLES = ['libre', 'quitado'];

const codificador = new TextEncoder();
const decodificador = new TextDecoder();

function valido(mensaje) {
  if (!mensaje || typeof mensaje !== 'object' || Array.isArray(mensaje)) return null;
  if (mensaje.tipo === 'estado') {
    if (!ESTADOS.includes(mensaje.estado) || !CONTROLES.includes(mensaje.control)) return null;
    return { tipo: 'estado', estado: mensaje.estado, control: mensaje.control };
  }
  if (mensaje.tipo === 'unirme') {
    if (mensaje.gamepad === undefined) return { tipo: 'unirme' };
    if (typeof mensaje.gamepad !== 'string' || mensaje.gamepad.length > 64) return null;
    return { tipo: 'unirme', gamepad: mensaje.gamepad };
  }
  if (mensaje.tipo === 'salir') return { tipo: 'salir' };
  return null;
}

export function codificarMensaje(mensaje) {
  const limpio = valido(mensaje);
  if (!limpio) throw new Error('Mensaje de juego inválido');
  const bytes = codificador.encode(JSON.stringify(limpio));
  if (bytes.length > TAMANO_MAXIMO) throw new Error('Mensaje de juego inválido');
  return bytes;
}

export function decodificarMensaje(datos) {
  if (!ArrayBuffer.isView(datos) || datos.byteLength > TAMANO_MAXIMO) return null;
  try {
    return valido(JSON.parse(decodificador.decode(datos)));
  } catch {
    return null;
  }
}

export function escucharJuego(room, identidadOtro, alRecibir) {
  const oyente = (payload, participant, _kind, topic) => {
    if (topic !== TOPICO_JUEGO || !identidadOtro || participant?.identity !== identidadOtro) return;
    const mensaje = decodificarMensaje(payload);
    if (mensaje) alRecibir(mensaje);
  };
  room.on('dataReceived', oyente);
  return () => room.off('dataReceived', oyente);
}

export function enviarJuego(room, identidadOtro, mensaje) {
  if (!room || !identidadOtro) return;
  const bytes = codificarMensaje(mensaje);
  room.localParticipant.publishData(bytes, { reliable: true, topic: TOPICO_JUEGO, destinationIdentities: [identidadOtro] })?.catch?.(() => {});
}
