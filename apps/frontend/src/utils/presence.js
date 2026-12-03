export const textoPresencia = { DESCONECTADO: 'Desconectado', EN_LINEA: 'En línea', AUSENTE: 'Ausente', NO_MOLESTAR: 'No molestar' };

export function presenciaDe(usuario) {
  if (!usuario?.disponibilidad) return undefined;
  if (usuario.disponibilidad === 'INVISIBLE') return usuario.enLinea === false ? 'DESCONECTADO' : 'AUSENTE';
  if (usuario.disponibilidad === 'EN_LINEA' && usuario.enLinea === false) return 'DESCONECTADO';
  return usuario.disponibilidad;
}
