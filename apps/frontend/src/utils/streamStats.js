const aMs = (segundos) => (typeof segundos === 'number' ? Math.round(segundos * 1000) : null);
const lista = (report) => (report ? Array.from(report.values()) : []);

function rttDelPar(estadisticas) {
  const pares = estadisticas.filter((item) => item.type === 'candidate-pair' && typeof item.currentRoundTripTime === 'number');
  const activo = pares.find((item) => item.nominated && item.state === 'succeeded') ?? pares[0];
  return aMs(activo?.currentRoundTripTime);
}

function kbps(previo, actual) {
  if (!previo) return null;
  const transcurrido = actual.tiempo - previo.tiempo;
  return transcurrido > 0 ? Math.max(0, Math.round(((actual.bytes - previo.bytes) * 8) / transcurrido)) : null;
}

function porcentaje(parte, total) {
  return total > 0 ? Math.round((Math.max(0, parte) / total) * 100) : 0;
}

export function resumirEnvio(report, previo = null) {
  const estadisticas = lista(report);
  const salida = estadisticas
    .filter((item) => item.type === 'outbound-rtp' && item.kind === 'video')
    .sort((a, b) => (b.bytesSent ?? 0) - (a.bytesSent ?? 0))[0];
  if (!salida) return { resumen: null, crudo: null };
  const remoto = estadisticas.find((item) => item.type === 'remote-inbound-rtp' && item.kind === 'video');
  const crudo = { bytes: salida.bytesSent ?? 0, tiempo: salida.timestamp ?? 0 };
  return {
    crudo,
    resumen: {
      fps: Math.round(salida.framesPerSecond ?? 0),
      kbps: kbps(previo, crudo),
      limitacion: salida.qualityLimitationReason ?? 'none',
      codificador: salida.encoderImplementation ?? null,
      rtt: aMs(remoto?.roundTripTime) ?? rttDelPar(estadisticas),
      perdida: typeof remoto?.fractionLost === 'number' ? Math.round(remoto.fractionLost * 100) : null,
    },
  };
}

export function resumirRecepcion(report, previo = null) {
  const estadisticas = lista(report);
  const entrada = estadisticas.find((item) => item.type === 'inbound-rtp' && item.kind === 'video');
  if (!entrada) return { resumen: null, crudo: null };
  const crudo = {
    bytes: entrada.bytesReceived ?? 0,
    tiempo: entrada.timestamp ?? 0,
    recibidos: entrada.packetsReceived ?? 0,
    perdidos: entrada.packetsLost ?? 0,
    demora: entrada.jitterBufferDelay ?? 0,
    emitidos: entrada.jitterBufferEmittedCount ?? 0,
  };
  const recibidos = previo ? crudo.recibidos - previo.recibidos : crudo.recibidos;
  const perdidos = previo ? crudo.perdidos - previo.perdidos : crudo.perdidos;
  const emitidos = previo ? crudo.emitidos - previo.emitidos : crudo.emitidos;
  const demora = previo ? crudo.demora - previo.demora : crudo.demora;
  return {
    crudo,
    resumen: {
      fps: Math.round(entrada.framesPerSecond ?? 0),
      kbps: kbps(previo, crudo),
      rtt: rttDelPar(estadisticas),
      perdida: porcentaje(perdidos, recibidos + perdidos),
      buffer: emitidos > 0 ? Math.round((demora / emitidos) * 1000) : null,
      decodificador: entrada.decoderImplementation ?? null,
    },
  };
}
