export default function RemotePlayBanner({ invitado, nombreOtro }) {
  const { estado, control } = invitado;
  if (estado === 'inactivo') return null;
  let texto = `${nombreOtro} está transmitiendo un juego`;
  let accion = null;
  if (control === 'quitado') {
    texto = `${nombreOtro} te sacó el control`;
  } else if (estado === 'pausado' && invitado.unido) {
    texto = `${nombreOtro} pausó tu control`;
  } else if (estado === 'jugando' && invitado.unido) {
    texto = invitado.oculto ? 'Volvé a esta pestaña para seguir jugando' : `Jugador 2 · ${invitado.gamepad ?? 'Gamepad'}`;
    accion = <button type="button" className="rp-btn" onClick={invitado.salir}>Salir</button>;
  } else if (invitado.esperandoGamepad) {
    texto = 'Apretá un botón de tu gamepad';
  } else if (estado === 'transmitiendo') {
    accion = <button type="button" className="rp-btn rp-btn-main" onClick={invitado.unirme}>Unirme con mi gamepad</button>;
  }
  return (
    <div className="rp-banner" role="status">
      <span>{texto}</span>
      {accion}
    </div>
  );
}
