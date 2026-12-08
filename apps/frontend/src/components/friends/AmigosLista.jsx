import { useMobileLayout } from '../../hooks/useMobileLayout.js';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { openConversation } from '../../services/conversationsService.js';
import { useConversations } from '../../context/ConversationsContext.jsx';
import Card, { ListRow } from '../ui/Card.jsx';
import SearchInput from '../ui/SearchInput.jsx';
import Icon from '../ui/Icon.jsx';
import Menu from '../ui/Menu.jsx';
import './amigosMenu.css';
import EmptyState from '../ui/EmptyState.jsx';
import { ConfirmDialog } from '../ui/Dialog.jsx';
import { BotonAccion } from './BotonAccion.jsx';
import { UsuarioInfo } from './UsuarioInfo.jsx';
import { presenciaDe, textoPresencia } from '../../utils/presence.js';

// Menu flotante de opciones en el celular: no empuja ni desacomoda la tarjeta.
function OpcionesAmigo({ usuario, onEliminar }) {
  const [open, setOpen] = useState(false);
  return <span className="friend-more">
    <button type="button" className={`lg pr ib friend-more-btn ${open ? 'is-open' : ''}`} aria-label={'Opciones de ' + usuario.nombreVisible} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
      <Icon name="puntos" size={19} />
    </button>
    <Menu open={open} onClose={() => setOpen(false)} label={'Opciones de ' + usuario.nombreVisible} className="friend-more-menu">
      <button type="button" role="menuitem" className="mi friend-more-danger" aria-label={`Eliminar a ${usuario.nombreVisible} de tus amigos`} onClick={() => { setOpen(false); onEliminar(usuario); }}>Eliminar de amigos</button>
    </Menu>
  </span>;
}


export function AmigosLista({ friends }) {
  const navigate = useNavigate();
  const mobile = useMobileLayout();
  const { remember } = useConversations();
  const [filtro, setFiltro] = useState('');
  const [eliminando, setEliminando] = useState(null);
  const [estado, setEstado] = useState({ busy: false, error: '' });

  if (friends.amigos.length === 0) {
    return <EmptyState icon="amigos" title="Todavía no tenés amigos">Buscá personas arriba.</EmptyState>;
  }

  const enLinea = friends.amigos.filter(({ usuario }) => usuario.disponibilidad === 'EN_LINEA').length;
  const visibles = friends.amigos.filter(({ usuario }) => `${usuario.nombreVisible} ${usuario.nombreUsuario}`.toLowerCase().includes(filtro.trim().toLowerCase()));

  async function confirmar() {
    setEstado({ busy: true, error: '' });
    try {
      await friends.eliminar(eliminando.id);
      setEliminando(null);
      setEstado({ busy: false, error: '' });
    } catch {
      setEstado({ busy: false, error: 'No se pudo eliminar. Probá de nuevo.' });
    }
  }

  return (
    <>
      <div className="fr-bar">
        <SearchInput className="fr-filter" label="Filtrar amigos" placeholder="Filtrar amigos" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
        <span className="fr-count">{friends.amigos.length} {friends.amigos.length === 1 ? 'amigo' : 'amigos'} · {enLinea} en línea</span>
      </div>
      <Card as="ul">
        {visibles.map(({ usuario }) => (
          <ListRow as="li" key={usuario.id}>
            <UsuarioInfo usuario={usuario} presencia>{textoPresencia[presenciaDe(usuario)]}</UsuarioInfo>
            <BotonAccion accion={async () => {
              const { conversacion } = await openConversation(usuario.id);
              remember(conversacion);
              navigate(`/conversaciones/${conversacion.id}`);
            }}>
              <Icon name="mensajes" size={15} stroke={2} />Conversar
            </BotonAccion>
            {mobile ? <OpcionesAmigo usuario={usuario} onEliminar={setEliminando} /> : <button type="button" className="li-quiet pr" aria-label={`Eliminar a ${usuario.nombreVisible} de tus amigos`} onClick={() => setEliminando(usuario)}>Eliminar</button>}

          </ListRow>
        ))}
      </Card>
      <ConfirmDialog
        open={eliminando !== null}
        title={`¿Eliminar a ${eliminando?.nombreVisible ?? ''} de tus amigos?`}
        confirmLabel={estado.busy ? 'Eliminando…' : 'Eliminar amigo'}
        loading={estado.busy}
        error={estado.error}
        onCancel={() => { setEliminando(null); setEstado({ busy: false, error: '' }); }}
        onConfirm={confirmar}
      >
        Ya no van a poder escribirse. Los mensajes que ya se mandaron siguen en el chat.
      </ConfirmDialog>
    </>
  );
}
