import { useNavigate } from 'react-router';
import { useAuth } from '../../hooks/useAuth.js';
import { useFriends } from '../../hooks/useFriends.js';
import { useCommunities } from '../../context/CommunitiesContext.jsx';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';
import './firstSteps.css';

// Guía del primer ingreso: cada paso se tilda solo cuando se cumple y la guía se va cuando están los tres.
export function usePrimerosPasos() {
  const { usuario } = useAuth();
  const friends = useFriends();
  const communities = useCommunities();
  const listo = friends.estado === 'listo' && !communities?.loading;
  const pasos = [
    { id: 'perfil', titulo: 'Completá tu perfil', detalle: 'Nombre y foto', hecho: Boolean(usuario?.fotoUrl), accion: 'Ir al perfil', to: '/perfil' },
    { id: 'amigos', titulo: 'Sumá a alguien', detalle: 'Buscalo por su usuario', hecho: friends.amigos.length > 0 || friends.enviadas.length > 0, accion: 'Buscar', to: '/amigos' },
    { id: 'comunidad', titulo: 'Entrá a una comunidad', detalle: 'Creá una o abrí un enlace de invitación', hecho: (communities?.items?.length ?? 0) > 0, accion: 'Crear', to: '/comunidades/nueva' },
  ];
  return { listo, pasos, hechos: pasos.filter((p) => p.hecho).length };
}

export default function FirstSteps({ pasos, hechos }) {
  const navigate = useNavigate();
  const siguiente = pasos.find((p) => !p.hecho)?.id;
  return (
    <section className="fs" aria-labelledby="fs-title">
      <span className="fs-count">{hechos} de {pasos.length}</span>
      <h1 id="fs-title" className="dsp fs-title">Empezá por tu gente</h1>
      <ol className="fs-list">
        {pasos.map((p, i) => (
          <li key={p.id} className={`fs-step ${p.hecho ? 'is-done' : ''}`}>
            <span className="fs-mark" aria-hidden="true">{p.hecho ? <Icon name="check" size={13} stroke={3} /> : i + 1}</span>
            <span className="fs-text"><b>{p.titulo}</b><span>{p.hecho ? 'Listo' : p.detalle}</span></span>
            {!p.hecho && <Button size="sm" variant={p.id === siguiente ? 'primario' : 'secundario'} onClick={() => navigate(p.to)}>{p.accion}</Button>}
          </li>
        ))}
      </ol>
    </section>
  );
}
