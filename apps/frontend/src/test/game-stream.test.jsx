import { EventEmitter } from 'node:events';
import { act, renderHook } from '@testing-library/react';
import { AudioPresets, Track } from 'livekit-client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pcmAFloat, useGameStream } from '../hooks/useGameStream.js';

describe('useGameStream', () => {
  let room;
  let pistaVideo;
  let pistaAudio;
  let contexto;
  let oyenteAudio;
  let quitarAudio;
  let puerto;

  const crearPista = (kind) => Object.assign(new EventTarget(), { kind, contentHint: '', stop: vi.fn(), applyConstraints: vi.fn(async () => {}) });

  beforeEach(() => {
    pistaVideo = crearPista('video');
    pistaAudio = crearPista('audio');
    puerto = { postMessage: vi.fn() };
    quitarAudio = vi.fn();
    room = Object.assign(new EventEmitter(), {
      localParticipant: {
        isScreenShareEnabled: false,
        setScreenShareEnabled: vi.fn(async () => {}),
        publishTrack: vi.fn(async () => {}),
        unpublishTrack: vi.fn(async () => {}),
      },
    });
    window.dialoDesktop = {
      puedeHostear: true,
      listarVentanas: vi.fn(async () => [{ id: 'window:10:0', nombre: 'Juego' }]),
      elegirVentana: vi.fn(async () => ({ audio: true })),
      alAudio: vi.fn((callback) => {
        oyenteAudio = callback;
        return quitarAudio;
      }),
      cortarAudio: vi.fn(async () => {}),
    };
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: { getDisplayMedia: vi.fn(async () => ({ getVideoTracks: () => [pistaVideo] })) },
    });
    vi.stubGlobal('AudioContext', class {
      constructor(opciones) {
        contexto = this;
        this.opciones = opciones;
        this.audioWorklet = { addModule: vi.fn(async () => {}) };
        this.close = vi.fn(async () => {});
      }

      createMediaStreamDestination() {
        return { stream: { getAudioTracks: () => [pistaAudio] } };
      }
    });
    vi.stubGlobal('AudioWorkletNode', class {
      constructor() {
        this.port = puerto;
        this.connect = vi.fn();
      }
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.dialoDesktop;
    delete navigator.mediaDevices;
  });

  test('publica la ventana y el audio del juego con los parámetros pedidos', async () => {
    room.localParticipant.isScreenShareEnabled = true;
    const { result } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.cargarVentanas());
    expect(result.current.ventanas).toEqual([{ id: 'window:10:0', nombre: 'Juego' }]);
    await act(() => result.current.empezar('window:10:0'));

    expect(room.localParticipant.setScreenShareEnabled).toHaveBeenCalledWith(false);
    expect(window.dialoDesktop.elegirVentana).toHaveBeenCalledWith('window:10:0');
    expect(navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledWith({ video: { width: 1280, height: 720, frameRate: 30 }, audio: false });
    expect(pistaVideo.applyConstraints).toHaveBeenCalledWith({ frameRate: 30 });
    expect(pistaVideo.contentHint).toBe('motion');
    expect(room.localParticipant.publishTrack).toHaveBeenNthCalledWith(1, pistaVideo, {
      source: Track.Source.ScreenShare,
      name: 'juego',
      videoCodec: 'h264',
      backupCodec: { codec: 'vp8', encoding: { maxBitrate: 2_500_000, maxFramerate: 30 } },
      videoEncoding: { maxBitrate: 2_500_000, maxFramerate: 30 },
      simulcast: false,
      degradationPreference: 'maintain-framerate',
    });
    expect(room.localParticipant.publishTrack).toHaveBeenNthCalledWith(2, pistaAudio, {
      source: Track.Source.ScreenShareAudio,
      name: 'juego-audio',
      dtx: false,
      red: false,
      audioPreset: AudioPresets.musicStereo,
    });
    expect(contexto.opciones).toEqual({ sampleRate: 44100 });
    expect(result.current.transmitiendo).toBe(true);
    expect(result.current.sinAudio).toBe(false);

    oyenteAudio(new Uint8Array([0, 0x40, 0, 0xc0, 1]));
    expect(Array.from(puerto.postMessage.mock.calls[0][0])).toEqual([0.5, -0.5]);
  });

  test('cambiar la calidad ajusta la captura y el codificador sin cortar', async () => {
    const parametros = { encodings: [{ maxBitrate: 2_500_000, maxFramerate: 30 }] };
    const sender = { getParameters: vi.fn(() => parametros), setParameters: vi.fn(async () => {}) };
    room.localParticipant.publishTrack.mockResolvedValueOnce({ track: { sender } });
    const { result } = renderHook(() => useGameStream({ room }));
    expect(result.current.calidad).toBe('fluido');
    await act(() => result.current.empezar('window:10:0'));
    await act(() => result.current.elegirCalidad('calidad'));
    expect(result.current.calidad).toBe('calidad');
    expect(pistaVideo.applyConstraints).toHaveBeenLastCalledWith({ frameRate: 60 });
    expect(sender.setParameters).toHaveBeenCalledWith({ encodings: [{ maxBitrate: 3_000_000, maxFramerate: 60 }] });
    expect(room.localParticipant.unpublishTrack).not.toHaveBeenCalled();
  });

  test('la calidad elegida antes de transmitir se usa al empezar', async () => {
    const { result } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.elegirCalidad('calidad'));
    await act(() => result.current.empezar('window:10:0'));
    expect(navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledWith({ video: { width: 1280, height: 720, frameRate: 60 }, audio: false });
    expect(room.localParticipant.publishTrack.mock.calls[0][1].videoEncoding).toEqual({ maxBitrate: 3_000_000, maxFramerate: 60 });
  });

  test('cambiar de ventana reemplaza el video sin despublicar', async () => {
    const replaceTrack = vi.fn(async () => {});
    room.localParticipant.publishTrack.mockResolvedValueOnce({ track: { replaceTrack } });
    const { result } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.empezar('window:10:0'));
    const nueva = crearPista('video');
    navigator.mediaDevices.getDisplayMedia.mockResolvedValueOnce({ getVideoTracks: () => [nueva] });
    let listo;
    await act(async () => {
      listo = await result.current.cambiar('window:20:0');
    });
    expect(listo).toBe(true);
    expect(window.dialoDesktop.elegirVentana).toHaveBeenLastCalledWith('window:20:0');
    expect(replaceTrack).toHaveBeenCalledWith(nueva, true);
    expect(pistaVideo.stop).toHaveBeenCalled();
    expect(room.localParticipant.unpublishTrack).not.toHaveBeenCalled();
    expect(room.localParticipant.publishTrack).toHaveBeenCalledTimes(2);
    expect(result.current.transmitiendo).toBe(true);
    await act(async () => pistaVideo.dispatchEvent(new Event('ended')));
    expect(result.current.transmitiendo).toBe(true);
    await act(async () => nueva.dispatchEvent(new Event('ended')));
    expect(result.current.transmitiendo).toBe(false);
  });

  test('sin audio del proceso sigue solo con video', async () => {
    window.dialoDesktop.elegirVentana.mockResolvedValue({ audio: false });
    const { result } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.empezar('window:10:0'));
    expect(room.localParticipant.publishTrack).toHaveBeenCalledTimes(1);
    expect(window.dialoDesktop.alAudio).not.toHaveBeenCalled();
    expect(result.current.transmitiendo).toBe(true);
    expect(result.current.sinAudio).toBe(true);
  });

  test('cortar despublica, detiene y cierra todo', async () => {
    const { result } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.empezar('window:10:0'));
    await act(() => result.current.cortar());
    expect(room.localParticipant.unpublishTrack).toHaveBeenCalledWith(pistaVideo);
    expect(room.localParticipant.unpublishTrack).toHaveBeenCalledWith(pistaAudio);
    expect(pistaVideo.stop).toHaveBeenCalled();
    expect(pistaAudio.stop).toHaveBeenCalled();
    expect(quitarAudio).toHaveBeenCalled();
    expect(window.dialoDesktop.cortarAudio).toHaveBeenCalled();
    expect(contexto.close).toHaveBeenCalled();
    expect(result.current.transmitiendo).toBe(false);
  });

  test('corta solo si se cierra el juego, se cae la sala o se desmonta', async () => {
    const { result, unmount } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.empezar('window:10:0'));
    await act(async () => pistaVideo.dispatchEvent(new Event('ended')));
    expect(result.current.transmitiendo).toBe(false);
    expect(room.localParticipant.unpublishTrack).toHaveBeenCalledTimes(2);

    await act(() => result.current.empezar('window:10:0'));
    await act(async () => room.emit('disconnected'));
    expect(room.localParticipant.unpublishTrack).toHaveBeenCalledTimes(4);

    await act(() => result.current.empezar('window:10:0'));
    await act(async () => unmount());
    expect(room.localParticipant.unpublishTrack).toHaveBeenCalledTimes(6);
  });

  test('si falla la captura limpia y avisa', async () => {
    navigator.mediaDevices.getDisplayMedia.mockRejectedValue(new Error('sin permiso'));
    const { result } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.empezar('window:10:0'));
    expect(room.localParticipant.publishTrack).not.toHaveBeenCalled();
    expect(window.dialoDesktop.cortarAudio).toHaveBeenCalled();
    expect(result.current.error).toBe('No se pudo transmitir el juego.');
    expect(result.current.transmitiendo).toBe(false);
  });

  test('sin dialoDesktop no hace nada', async () => {
    delete window.dialoDesktop;
    const { result } = renderHook(() => useGameStream({ room }));
    await act(() => result.current.cargarVentanas());
    await act(() => result.current.empezar('window:10:0'));
    expect(navigator.mediaDevices.getDisplayMedia).not.toHaveBeenCalled();
    expect(room.localParticipant.publishTrack).not.toHaveBeenCalled();
    expect(result.current.ventanas).toEqual([]);
  });

  test('pcmAFloat guarda el byte suelto para el próximo pedazo', () => {
    const primero = pcmAFloat(new Uint8Array(0), new Uint8Array([0, 0x40, 0, 0x40, 0]));
    expect(Array.from(primero.muestras)).toEqual([0.5, 0.5]);
    expect(Array.from(primero.resto)).toEqual([0]);
    const segundo = pcmAFloat(primero.resto, new Uint8Array([0xc0, 0, 0xc0]));
    expect(Array.from(segundo.muestras)).toEqual([-0.5, -0.5]);
    expect(segundo.resto).toHaveLength(0);
  });
});
