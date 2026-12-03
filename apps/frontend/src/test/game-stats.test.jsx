import { EventEmitter } from 'node:events';
import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import RemotePlayStats, { textoStats } from '../components/calls/RemotePlayStats.jsx';
import { useRemotePlayGuest } from '../hooks/useRemotePlayGuest.js';
import { esPistaDeJuego, minimizarBuffer } from '../utils/gameLatency.js';
import { resumirEnvio, resumirRecepcion } from '../utils/streamStats.js';

const reporte = (...items) => new Map(items.map((item, indice) => [String(indice), item]));

describe('resumen de estadísticas', () => {
  test('del host toma fps, bitrate, limitación, codificador y RTT', () => {
    const salida = { type: 'outbound-rtp', kind: 'video', framesPerSecond: 59.6, qualityLimitationReason: 'cpu', encoderImplementation: 'MediaFoundationVideoEncoder' };
    const remoto = { type: 'remote-inbound-rtp', kind: 'video', roundTripTime: 0.042, fractionLost: 0.02 };
    const primero = resumirEnvio(reporte({ ...salida, bytesSent: 1_000_000, timestamp: 1000 }, remoto));
    expect(primero.resumen).toEqual({ fps: 60, kbps: null, limitacion: 'cpu', codificador: 'MediaFoundationVideoEncoder', rtt: 42, perdida: 2 });
    const segundo = resumirEnvio(reporte({ ...salida, bytesSent: 1_375_000, timestamp: 2000 }, remoto), primero.crudo);
    expect(segundo.resumen.kbps).toBe(3000);
  });

  test('del host usa el par de candidatos si no hay RTT remoto', () => {
    const { resumen } = resumirEnvio(reporte(
      { type: 'outbound-rtp', kind: 'video', bytesSent: 10, timestamp: 1 },
      { type: 'candidate-pair', nominated: true, state: 'succeeded', currentRoundTripTime: 0.03 },
    ));
    expect(resumen.rtt).toBe(30);
    expect(resumen.limitacion).toBe('none');
  });

  test('del invitado calcula pérdida y buffer entre mediciones', () => {
    const entrada = { type: 'inbound-rtp', kind: 'video', framesPerSecond: 58 };
    const par = { type: 'candidate-pair', nominated: true, state: 'succeeded', currentRoundTripTime: 0.05 };
    const primero = resumirRecepcion(reporte({ ...entrada, bytesReceived: 0, timestamp: 0, packetsReceived: 100, packetsLost: 0, jitterBufferDelay: 1, jitterBufferEmittedCount: 50 }, par));
    const segundo = resumirRecepcion(reporte({ ...entrada, bytesReceived: 250_000, timestamp: 1000, packetsReceived: 190, packetsLost: 10, jitterBufferDelay: 2.2, jitterBufferEmittedCount: 110 }, par), primero.crudo);
    expect(segundo.resumen).toMatchObject({ fps: 58, kbps: 2000, rtt: 50, perdida: 10, buffer: 20 });
  });

  test('sin pista de video no hay resumen', () => {
    expect(resumirEnvio(undefined).resumen).toBeNull();
    expect(resumirRecepcion(reporte({ type: 'inbound-rtp', kind: 'audio' })).resumen).toBeNull();
  });
});

describe('indicador de rendimiento', () => {
  afterEach(() => vi.useRealTimers());

  test('arma textos secos para cada rol', () => {
    expect(textoStats({ fps: 60, kbps: 2800, rtt: 35, limitacion: 'bandwidth', codificador: 'OpenH264' }, 'host')).toEqual(['60 fps', '2.8 Mbps', 'RTT 35 ms', 'Límite: red', 'OpenH264']);
    expect(textoStats({ fps: 58, kbps: null, rtt: null, perdida: 0, buffer: 12 }, 'invitado')).toEqual(['58 fps', '– Mbps', 'RTT – ms', 'Pérdida 0%', 'Buffer 12 ms']);
  });

  test('mide la pista del juego del host cada segundo', async () => {
    vi.useFakeTimers();
    const getRTCStatsReport = vi.fn(async () => reporte({ type: 'outbound-rtp', kind: 'video', framesPerSecond: 30, bytesSent: 0, timestamp: 0, qualityLimitationReason: 'none' }));
    const room = { localParticipant: { getTrackPublicationByName: (nombre) => (nombre === 'juego' ? { track: { getRTCStatsReport } } : undefined) } };
    render(<RemotePlayStats room={room} identidadOtro="usuario-2" rol="host" />);
    await act(async () => {});
    expect(screen.getByLabelText('Rendimiento del juego')).toHaveTextContent('30 fps');
    await act(async () => vi.advanceTimersByTime(1000));
    expect(getRTCStatsReport).toHaveBeenCalledTimes(2);
  });

  test('sin rol no muestra nada', () => {
    const { container } = render(<RemotePlayStats room={{}} identidadOtro="usuario-2" rol={null} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe('latencia del invitado', () => {
  test('pide buffer mínimo con jitterBufferTarget o playoutDelayHint', () => {
    const moderno = { jitterBufferTarget: 200 };
    const viejo = {};
    expect(minimizarBuffer(moderno)).toBe(true);
    expect(moderno.jitterBufferTarget).toBe(0);
    expect(minimizarBuffer(viejo)).toBe(true);
    expect(viejo.playoutDelayHint).toBe(0);
    expect(minimizarBuffer(undefined)).toBe(false);
  });

  test('solo aplica a las pistas del juego del otro participante', () => {
    expect(esPistaDeJuego({ trackName: 'juego' }, { identity: 'usuario-2' }, 'usuario-2')).toBe(true);
    expect(esPistaDeJuego({ trackName: 'juego-audio' }, { identity: 'usuario-2' }, 'usuario-2')).toBe(true);
    expect(esPistaDeJuego({ trackName: 'camera' }, { identity: 'usuario-2' }, 'usuario-2')).toBe(false);
    expect(esPistaDeJuego({ trackName: 'juego' }, { identity: 'usuario-3' }, 'usuario-2')).toBe(false);
  });

  test('el invitado ajusta las pistas ya suscriptas y las nuevas', () => {
    const existente = { jitterBufferTarget: 100 };
    const camara = { jitterBufferTarget: 100 };
    const otro = { identity: 'usuario-2', trackPublications: new Map([['a', { trackName: 'juego', track: { receiver: existente } }], ['b', { trackName: 'camera', track: { receiver: camara } }]]) };
    const room = Object.assign(new EventEmitter(), { remoteParticipants: new Map([['usuario-2', otro]]), localParticipant: { publishData: vi.fn(async () => {}) } });
    renderHook(() => useRemotePlayGuest({ room, identidadOtro: 'usuario-2' }));
    expect(existente.jitterBufferTarget).toBe(0);
    expect(camara.jitterBufferTarget).toBe(100);
    const nuevo = { jitterBufferTarget: 100 };
    act(() => room.emit('trackSubscribed', { receiver: nuevo }, { trackName: 'juego-audio' }, otro));
    expect(nuevo.jitterBufferTarget).toBe(0);
  });
});
