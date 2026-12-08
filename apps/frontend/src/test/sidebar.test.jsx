import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import Sidebar from '../components/shell/Sidebar.jsx';

vi.mock('../hooks/useAuth.js', () => ({ useAuth: () => ({ usuario: { nombreVisible: 'Fabri', disponibilidad: 'EN_LINEA' } }) }));
vi.mock('../hooks/useFriends.js', () => ({ useFriends: () => ({ recibidas: [{}, {}] }) }));
vi.mock('../context/ConversationsContext.jsx', () => ({
  useConversations: () => ({ items: [{ id: 7, otroUsuario: { nombreVisible: 'Cande Ríos', nombreUsuario: 'cande' }, ultimoMensaje: { contenido: 'Mandame la foto', fechaCreacion: new Date().toISOString() } }] }),
}));
vi.mock('../context/CommunitiesContext.jsx', () => ({ useCommunities: () => ({ items: [{ id: 3, nombre: 'Taller de Redes' }] }) }));

it('filtra entre amigos y comunidades, y muestra la fila de Amigos en Amigos', () => {
  render(<MemoryRouter initialEntries={['/conversaciones/7']}><Sidebar /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /Cande Ríos/ })).toHaveAttribute('href', '/conversaciones/7');
  expect(screen.getByRole('link', { name: /Taller de Redes/ })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Amigos/ })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('tab', { name: 'Amigos' }));
  expect(screen.getByRole('link', { name: /Amigos/ })).toBeInTheDocument();
  expect(screen.getByText('2 solicitudes nuevas')).toBeInTheDocument();
  expect(screen.queryByText('Taller de Redes')).not.toBeInTheDocument();

  fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'zzz' } });
  expect(screen.queryByText('Cande Ríos')).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Amigos/ })).not.toBeInTheDocument();
});

it('abrir /amigos o una comunidad no cambia el filtro Todo', () => {
  render(<MemoryRouter initialEntries={['/comunidades/3']}><Sidebar /></MemoryRouter>);
  expect(screen.getByRole('tab', { name: 'Todo' })).toHaveAttribute('aria-selected', 'true');
  expect(screen.getByRole('link', { name: /Cande Ríos/ })).toBeInTheDocument();
});

it('el filtro Comunidades filtra el lateral y suma la fila Comunidades', () => {
  render(<MemoryRouter initialEntries={['/conversaciones/7']}><Sidebar /></MemoryRouter>);
  expect(screen.queryByRole('link', { name: /^Comunidades/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Comunidades' }));
  expect(screen.getByRole('link', { name: /^Comunidades/ })).toHaveAttribute('href', '/comunidades');
  expect(screen.getByRole('link', { name: /Taller de Redes/ })).toBeInTheDocument();
  expect(screen.queryByText('Cande Ríos')).not.toBeInTheDocument();
});

it('notificaciones reemplaza el contenido lateral y Escape devuelve la lista y el foco', async () => {
  render(<MemoryRouter initialEntries={['/conversaciones/7']}><Sidebar /></MemoryRouter>);
  const bell = screen.getByRole('button', {name:/Notificaciones:/});
  // jsdom no calcula rectángulos de layout. La campana sigue visible al cerrar el panel.
  vi.spyOn(bell, 'getClientRects').mockReturnValue([new DOMRect(0, 0, 44, 44)]);
  bell.focus();
  fireEvent.click(bell);
  const sidebar = screen.getByRole('complementary');
  const panel = within(sidebar).getByRole('dialog', {name:'Notificaciones'});
  expect(panel).toHaveAttribute('aria-modal','false');
  expect(screen.queryByRole('textbox',{name:'Buscar'})).not.toBeInTheDocument();
  expect(screen.queryByRole('link',{name:/Cande Ríos/})).not.toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Volver' })).toHaveFocus());
  fireEvent.keyDown(document,{key:'Escape'});
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('textbox',{name:'Buscar'})).toBeInTheDocument();
  await waitFor(() => expect(bell).toHaveFocus());
});
