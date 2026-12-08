import { useRef, useState } from 'react';
import Icon from '../ui/Icon.jsx';
import { API_URL } from '../../constants/api.js';

const clock = seconds => {
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0');
};
const mediaTime = value => Number.isFinite(value) && value > 0 ? value : 0;

export default function AudioMessage({ file }) {
  const ref = useRef(null);
  const finished = useRef(false);
  const [{ elapsed, duration }, setPosition] = useState({ elapsed: 0, duration: 0 });
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState('');
  const seekable = duration > 0 && !error;
  const percent = seekable ? (elapsed / duration) * 100 : 0;

  function syncPosition({ currentTarget: audio }) {
    if (finished.current) return;
    const elapsed = mediaTime(audio.currentTime);
    const duration = mediaTime(audio.duration);
    setPosition(previous => {
      const total = duration || previous.duration;
      return { elapsed: total ? Math.min(elapsed, total) : elapsed, duration: total };
    });
  }

  function finish({ currentTarget: audio }) {
    finished.current = true;
    const duration = mediaTime(audio.duration);
    const elapsed = mediaTime(audio.currentTime);
    setPlaying(false);
    setPosition(previous => {
      const end = duration || Math.max(elapsed, previous.elapsed, previous.duration);
      return { elapsed: end, duration: end };
    });
  }

  function seek(value) {
    finished.current = false;
    ref.current.currentTime = value;
    setPosition(previous => ({ ...previous, elapsed: value }));
  }

  async function toggleAudio() {
    const audio = ref.current;
    try {
      if (playing) {
        audio.pause();
        return;
      }
      if (finished.current || audio.ended) seek(0);
      await audio.play();
    } catch {
      setError('No se pudo reproducir el audio.');
    }
  }

  function changeSpeed() {
    const next = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1;
    ref.current.playbackRate = next;
    setSpeed(next);
  }

  return (
    <div className="voice-message">
      <button type="button" className="voice-play" aria-label={playing ? 'Pausar audio' : 'Reproducir audio'}
        disabled={Boolean(error)} onClick={toggleAudio}>
        <Icon name={playing ? 'pausa' : 'play'} size={22} />
      </button>
      <div className="voice-track">
        <span className="voice-label">Mensaje de voz</span>
        <div className="voice-timeline" style={{ '--voice-progress': percent + '%' }}>
          <input type="range" min="0" max={seekable ? duration : 1} step="any" value={seekable ? elapsed : 0}
            disabled={!seekable} aria-label="Posición del audio"
            aria-valuetext={seekable ? clock(elapsed) + ' de ' + clock(duration) : clock(elapsed)}
            onChange={event => seek(Number(event.currentTarget.value))} />
        </div>
        <span className="voice-time">{error || (seekable ? clock(elapsed) + ' / ' + clock(duration) : clock(elapsed))}</span>
      </div>
      <button type="button" className="voice-speed" aria-label={'Velocidad de audio ' + speed + 'x'}
        disabled={Boolean(error)} onClick={changeSpeed}>{speed}×</button>
      <audio ref={ref} preload="metadata" src={`${API_URL}/files/${file.id}`} aria-label="Mensaje de voz"
        onLoadedMetadata={syncPosition} onDurationChange={syncPosition} onTimeUpdate={syncPosition}
        onSeeked={syncPosition} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={finish} onError={() => { setPlaying(false); setError('Audio no disponible.'); }} />
      {error && <span className="sr-only" role="alert">{error}</span>}
    </div>
  );
}
