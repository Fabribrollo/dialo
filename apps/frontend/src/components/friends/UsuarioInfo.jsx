import Avatar from '../ui/Avatar.jsx';
import { RowText } from '../ui/Card.jsx';
import { openProfile } from '../../utils/profiles.js';
import { presenciaDe } from '../../utils/presence.js';

export function UsuarioInfo({ usuario, presencia = false, children }) {
  return (
    <button type="button" className="li-profile" onClick={() => openProfile(usuario.id)}>
      <Avatar nombre={usuario.nombreVisible} foto={usuario.fotoUrl} color={usuario.colorAvatar} size={44} presence={presencia ? presenciaDe(usuario) : undefined} />
      <RowText title={usuario.nombreVisible}>{children ?? `@${usuario.nombreUsuario}`}</RowText>
    </button>
  );
}
