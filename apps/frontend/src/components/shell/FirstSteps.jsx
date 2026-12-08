import { useMobileLayout } from '../../hooks/useMobileLayout.js';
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
  const mobile = useMobileLayout();
  const [enlace, setEnlace] = useState('');
  const [error, setError] = useState('');
  const unirme = (e) => {
    e.preventDefault();
    const codigo = codigoDeEnlace(enlace);
    if (!codigo) { setError('Ese enlace no es una invitación de Dialo.'); return; }
    navigate(invitationPath(codigo));
  };
  const invitationForm = (
    <form className={mobile ? "fs-card fs-invite-form" : "fs-card"} onSubmit={unirme}>
          {!mobile && <><span className="fs-ic"><Icon name="enlace" size={20} stroke={2} /></span><b>Unirme con un enlace</b></>}
          <label className="sr-only" htmlFor="fs-enlace">Enlace de invitación</label>
          <input id="fs-enlace" className="fs-input" placeholder="Pegá el enlace" value={enlace} aria-invalid={Boolean(error)} aria-describedby={error ? 'fs-error' : undefined} onChange={(e) => { setEnlace(e.target.value); setError(''); }} />
          {error && <span id="fs-error" className="fs-error" role="alert">{error}</span>}
          <Button size="sm" variant="secundario" type="submit" disabled={!enlace.trim()}>Unirme</Button>
        </form>
  );
  return (
    <section className="fs" aria-labelledby="fs-title">
      <h1 id="fs-title" className="dsp fs-title">Empezá por tu gente</h1>
      <p className="fs-sub">Elegí por dónde arrancar.</p>
      <div className="fs-cards">
        <div className="fs-card">
          <span className="fs-ic"><Icon name="amigos" size={20} stroke={2} /></span>
          <b>Buscar personas</b>
          <span>Encontrá a alguien por su usuario y empezá a chatear.</span>
          <Button size="sm" onClick={() => navigate('/amigos', { state: { buscarPersonas: true } })}>Buscar</Button>
        </div>
        <div className="fs-card">
          <span className="fs-ic"><Icon name="comunidades" size={20} stroke={2} /></span>
          <b>Crear comunidad</b>
          <span>Armá un espacio con canales de texto y de voz.</span>
          <Button size="sm" variant="secundario" onClick={() => navigate('/comunidades/nueva')}>Crear</Button>
        </div>
        {mobile ? <details className="mobile-disclosure fs-invite">
          <summary><Icon name="enlace" size={18} /><span>Tengo una invitación</span><Icon name="chevron" size={16} /></summary>
          {invitationForm}
        </details> : invitationForm}

      </div>
    </section>
  );
}
