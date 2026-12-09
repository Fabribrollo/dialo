import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { DIAPOSITIVAS } from '../components/presentation/slides.jsx';
import { usePageTitle } from '../hooks/usePageTitle.js';
import { saveKeyFromUrl } from '../services/presentationService.js';
import '../components/presentation/presentation.css';

const ANCHO = 1920;
const ALTO = 1080;
const INTERACTIVOS = 'a, button, input, textarea, select, label, form';

function leerPosicion() {
  const numero = Number(window.location.hash.slice(1));
  return Number.isInteger(numero) && numero >= 1 && numero <= DIAPOSITIVAS.length ? numero - 1 : 0;
}

function useEscala() {
  const [escala, setEscala] = useState(1);
  useLayoutEffect(() => {
    const medir = () => setEscala(Math.min(window.innerWidth / ANCHO, window.innerHeight / ALTO));
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, []);
  return escala;
}

export default function PresentationPage() {
  usePageTitle('Presentación');
  const escala = useEscala();
  const [posicion, setPosicion] = useState(() => ({ indice: leerPosicion(), paso: 0 }));
  const { indice, paso } = posicion;
  const { Diapositiva } = DIAPOSITIVAS[indice];

  const avanzar = useCallback(() => {
    setPosicion(({ indice: i, paso: p }) => {
      if (p < (DIAPOSITIVAS[i].pasos ?? 0)) return { indice: i, paso: p + 1 };
      if (i < DIAPOSITIVAS.length - 1) return { indice: i + 1, paso: 0 };
      return { indice: i, paso: p };
    });
  }, []);

  const retroceder = useCallback(() => {
    setPosicion(({ indice: i, paso: p }) => {
      if (p > 0) return { indice: i, paso: p - 1 };
      if (i > 0) return { indice: i - 1, paso: DIAPOSITIVAS[i - 1].pasos ?? 0 };
      return { indice: i, paso: p };
    });
  }, []);

  useEffect(() => {
    saveKeyFromUrl();
  }, []);

  useEffect(() => {
    window.history.replaceState(null, '', `#${indice + 1}`);
  }, [indice]);

  useEffect(() => {
    const alTeclear = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        avanzar();
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) {
        e.preventDefault();
        retroceder();
      } else if (e.key === 'Home') {
        setPosicion({ indice: 0, paso: 0 });
      } else if (e.key === 'End') {
        setPosicion({ indice: DIAPOSITIVAS.length - 1, paso: 0 });
      } else if (e.key === 'f' || e.key === 'F') {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [avanzar, retroceder]);

  const alHacerClick = (e) => {
    if (e.target.closest(INTERACTIVOS)) return;
    avanzar();
  };

  const alHacerClickDerecho = (e) => {
    if (e.target.closest('input, textarea')) return;
    e.preventDefault();
    retroceder();
  };

  return (
    <main className="pres-escena" onClick={alHacerClick} onContextMenu={alHacerClickDerecho}>
      <div className="pres-lienzo" style={{ transform: `scale(${escala}) translate(-50%, -50%)` }}>
        <section key={indice} className="pres-diapo" aria-roledescription="diapositiva" aria-label={`${indice + 1} de ${DIAPOSITIVAS.length}`}>
          <Diapositiva paso={paso} />
        </section>
      </div>
      <div className="pres-progreso" style={{ width: `${((indice + 1) / DIAPOSITIVAS.length) * 100}%` }} />
    </main>
  );
}
