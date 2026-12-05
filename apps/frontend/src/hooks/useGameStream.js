import { useCallback, useEffect, useRef, useState } from 'react';
import URL_WORKLET from '../utils/gameAudioWorklet.js?url&no-inline';

export const FORMATO_AUDIO = { frecuencia: 44100, canales: 2 };
export const OPCIONES_VIDEO = { width: 1280, height: 720 };
export const CALIDADES = {
  fluido: { frameRate: 30, maxBitrate: 2_500_000 },
  calidad: { frameRate: 60, maxBitrate: 3_000_000 },
};
export const CALIDAD_INICIAL = 'fluido';
export const codificacionDe = (calidad) => ({ maxBitrate: CALIDADES[calidad].maxBitrate, maxFramerate: CALIDADES[calidad].frameRate });
export const CODEC_VIDEO = 'h264';
export const CODEC_RESPALDO = 'vp8';
const BYTES_POR_CUADRO = FORMATO_AUDIO.canales * 2;

export function pcmAFloat(resto, datos) {
  const bytes = new Uint8Array(resto.length + datos.length);
  bytes.set(resto);
  bytes.set(datos, resto.length);
  const utiles = bytes.length - (bytes.length % BYTES_POR_CUADRO);
  const enteros = new Int16Array(bytes.buffer, 0, utiles / 2);
  return { muestras: Float32Array.from(enteros, (muestra) => muestra / 32768), resto: bytes.slice(utiles) };
}

async function capturar(escritorio, idVentana, calidad) {
  const { frameRate } = CALIDADES[calidad];
  const { audio } = await escritorio.elegirVentana(idVentana);
  const flujo = await navigator.mediaDevices.getDisplayMedia({ video: { ...OPCIONES_VIDEO, frameRate }, audio: false });
  const video = flujo.getVideoTracks()[0];
  video.contentHint = 'motion';
  await video.applyConstraints({ frameRate }).catch(() => {});
  return { audio, video };
}

export function useGameStream({ room }) {
  const puedeHostear = window.dialoDesktop?.puedeHostear === true;
  const [ventanas, setVentanas] = useState([]);
  const [transmitiendo, setTransmitiendo] = useState(false);
  const [sinAudio, setSinAudio] = useState(false);
  const [error, setError] = useState('');
  const recursos = useRef(null);
  const [calidad, setCalidad] = useState(CALIDAD_INICIAL);
  const calidadActual = useRef(CALIDAD_INICIAL);

  const liberar = useCallback(async (actual) => {
    if (!actual) return;
    actual.quitarAudio?.();
    window.dialoDesktop?.cortarAudio();
    for (const pista of [actual.video, actual.audio]) {
      if (!pista) continue;
      await room?.localParticipant.unpublishTrack(pista).catch(() => {});
      pista.stop();
    }
    await actual.contexto?.close().catch(() => {});
    setTransmitiendo(false);
    setSinAudio(false);
  }, [room]);

  const cortar = useCallback(() => {
    const actual = recursos.current;
    recursos.current = null;
    return liberar(actual);
  }, [liberar]);

  const cargarVentanas = useCallback(async () => {
    if (!puedeHostear) return;
    setVentanas(await window.dialoDesktop.listarVentanas());
  }, [puedeHostear]);

  const vigilarFin = useCallback((actual) => {
    const pista = actual.video;
    pista.addEventListener('ended', () => {
      if (recursos.current === actual && actual.video === pista) cortar();
    });
  }, [cortar]);

  const publicarAudio = useCallback(async (actual, vigente) => {
    const { Track, AudioPresets } = await import('livekit-client');
    actual.contexto = new AudioContext({ sampleRate: FORMATO_AUDIO.frecuencia });
    await actual.contexto.audioWorklet.addModule(URL_WORKLET);
    if (!vigente()) return false;
    const reproductor = new AudioWorkletNode(actual.contexto, 'reproductor-captura', {
      numberOfOutputs: 1,
      outputChannelCount: [FORMATO_AUDIO.canales],
      processorOptions: { canales: FORMATO_AUDIO.canales },
    });
    const destino = actual.contexto.createMediaStreamDestination();
    reproductor.connect(destino);
    let resto = new Uint8Array(0);
    actual.quitarAudio = window.dialoDesktop.alAudio((datos) => {
      const convertido = pcmAFloat(resto, datos);
      resto = convertido.resto;
      reproductor.port.postMessage(convertido.muestras, [convertido.muestras.buffer]);
    });
    actual.audio = destino.stream.getAudioTracks()[0];
    await room.localParticipant.publishTrack(actual.audio, {
      source: Track.Source.ScreenShareAudio,
      name: 'juego-audio',
      dtx: false,
      red: false,
      audioPreset: AudioPresets.musicStereo,
    });
    return vigente();
  }, [room]);

  const empezar = useCallback(async (idVentana) => {
    if (!puedeHostear || !room) return;
    setError('');
    await cortar();
    const actual = {};
    recursos.current = actual;
    const vigente = () => recursos.current === actual;
    try {
      const { Track } = await import('livekit-client');
      if (room.localParticipant.isScreenShareEnabled) await room.localParticipant.setScreenShareEnabled(false);
      const { audio, video } = await capturar(window.dialoDesktop, idVentana, calidadActual.current);
      actual.video = video;
      if (!vigente()) return liberar(actual);
      vigilarFin(actual);
      actual.publicacion = await room.localParticipant.publishTrack(actual.video, {
        source: Track.Source.ScreenShare,
        name: 'juego',
        videoCodec: CODEC_VIDEO,
        backupCodec: { codec: CODEC_RESPALDO, encoding: codificacionDe(calidadActual.current) },
        videoEncoding: codificacionDe(calidadActual.current),
        simulcast: false,
        degradationPreference: 'maintain-framerate',
      });
      if (!vigente()) return liberar(actual);
      if (audio && !(await publicarAudio(actual, vigente))) return liberar(actual);
      setSinAudio(!audio);
      setTransmitiendo(true);
      return true;
    } catch (e) {
      if (vigente()) await cortar();
      else await liberar(actual);
      if (e?.name !== 'NotAllowedError') setError('No se pudo transmitir el juego.');
    }
  }, [puedeHostear, room, cortar, liberar, vigilarFin, publicarAudio]);

  const cambiar = useCallback(async (idVentana) => {
    const actual = recursos.current;
    if (!actual?.publicacion) return empezar(idVentana);
    setError('');
    const vigente = () => recursos.current === actual;
    try {
      const { audio, video } = await capturar(window.dialoDesktop, idVentana, calidadActual.current);
      if (!vigente()) {
        video.stop();
        return false;
      }
      const anterior = actual.video;
      actual.video = video;
      await actual.publicacion.track.replaceTrack(video, true);
      anterior.stop();
      if (!vigente()) return false;
      vigilarFin(actual);
      if (audio && !actual.audio && !(await publicarAudio(actual, vigente))) return false;
      setSinAudio(!audio);
      return true;
    } catch (e) {
      if (e?.name !== 'NotAllowedError') setError('No se pudo cambiar la ventana.');
      return false;
    }
  }, [empezar, vigilarFin, publicarAudio]);

  useEffect(() => {
    if (!room) return undefined;
    const alDesconectar = () => cortar();
    room.on('disconnected', alDesconectar);
    return () => {
      room.off('disconnected', alDesconectar);
      cortar();
    };
  }, [room, cortar]);

  const elegirCalidad = useCallback(async (nueva) => {
    if (!CALIDADES[nueva]) return;
    calidadActual.current = nueva;
    setCalidad(nueva);
    const actual = recursos.current;
    if (!actual?.video) return;
    const { frameRate, maxBitrate } = CALIDADES[nueva];
    await actual.video.applyConstraints({ frameRate }).catch(() => {});
    const sender = actual.publicacion?.track?.sender;
    if (!sender) return;
    const parametros = sender.getParameters();
    (parametros.encodings ?? []).forEach((codificacion) => {
      codificacion.maxBitrate = maxBitrate;
      codificacion.maxFramerate = frameRate;
    });
    await sender.setParameters(parametros).catch(() => {});
  }, []);

  return { ventanas, cargarVentanas, empezar, cambiar, cortar, transmitiendo, sinAudio, error, calidad, elegirCalidad };
}
