export const PISTAS_JUEGO = ['juego', 'juego-audio'];

export function minimizarBuffer(receiver) {
  if (!receiver) return false;
  if ('jitterBufferTarget' in receiver) receiver.jitterBufferTarget = 0;
  else receiver.playoutDelayHint = 0;
  return true;
}

export function esPistaDeJuego(publicacion, participante, identidadOtro) {
  return Boolean(identidadOtro) && participante?.identity === identidadOtro && PISTAS_JUEGO.includes(publicacion?.trackName);
}
