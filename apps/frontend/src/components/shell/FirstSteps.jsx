import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useCommunities } from '../../context/CommunitiesContext.jsx';
import { invitationPath, validInvitationCode } from '../../utils/invitations.js';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import './firstSteps.css';

// Primer ingreso: tres opciones a la vista, sin orden ni avance. Desaparece con el primer chat o la primera comunidad.
export function usePrimerIngreso(sinChats) {
  const communities = useCommunities();
  return sinChats && !communities?.loading && !communities?.error && !(communities?.items?.length);
}

export function codigoDeEnlace(texto) {
  const limpio = texto.trim();
  const codigo = /\/invitacion\/([^/?#\s]+)/.exec(limpio)?.[1] ?? limpio;
  return validInvitationCode(codigo) ? codigo : null;
}

export default function FirstSteps() {
  const navigate = useNavigate();
  const [busqueda, setBusqueda] = useState('');
  const [enlace, setEnlace] = useState('');
  const [error, setError] = useState('');
  const buscar = (e) => {
    e.preventDefault();
    navigate('/amigos', { state: { buscarPersonas: true, busqueda: busqueda.trim() } });
  };
  const unirme = (e) => {
    e.preventDefault();
    const codigo = codigoDeEnlace(enlace);
    if (!codigo) { setError('Ese enlace no es una invitación de Dialo.'); return; }
    navigate(invitationPath(codigo));
  };
  return (
    <section className="fs" aria-labelledby="fs-title">
      <h1 id="fs-title" className="dsp fs-title">Elegí por dónde arrancar.</h1>
      <div className="fs-bento">
        <form className="fs-tile fs-buscar" onSubmit={buscar}>
          <span className="fs-ic"><Icon name="amigos" size={20} stroke={2} /></span>
          <b className="dsp fs-big">Buscá a tu gente</b>
          <span className="fs-desc">Escribí un usuario y empezá a chatear.</span>
          <div className="fs-row">
            <label className="sr-only" htmlFor="fs-usuario">Usuario</label>
            <input id="fs-usuario" className="fs-input" placeholder="@usuario" autoCapitalize="none" maxLength={32} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            <Button size="sm" type="submit">Buscar</Button>
          </div>
        </form>
        <button type="button" className="fs-tile fs-crear" onClick={() => navigate('/comunidades/nueva')}>
          <b>Crear comunidad</b>
          <span className="fs-desc">Canales de texto y de voz para tu grupo.</span>
          <span className="fs-pill">Crear</span>
          <span className="fs-deco" aria-hidden="true"><Icon name="comunidades" size={96} stroke={1.6} /></span>
        </button>
        <form className="fs-tile fs-invitacion" onSubmit={unirme}>
          <b>Tengo una invitación</b>
          <span className="fs-desc">Pegá el enlace que te pasaron.</span>
          <div className="fs-row">
            <label className="sr-only" htmlFor="fs-enlace">Enlace de invitación</label>
            <input id="fs-enlace" className="fs-input" placeholder="Pegá el enlace" value={enlace} aria-invalid={Boolean(error)} aria-describedby={error ? 'fs-error' : undefined} onChange={(e) => { setEnlace(e.target.value); setError(''); }} />
            <button type="submit" className="fs-pill" disabled={!enlace.trim()}>Unirme</button>
          </div>
          {error && <span id="fs-error" className="fs-error" role="alert">{error}</span>}
        </form>
      </div>
    </section>
  );
}
