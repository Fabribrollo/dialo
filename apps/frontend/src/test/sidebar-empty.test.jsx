import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it, vi } from 'vitest';
import Sidebar from '../components/shell/Sidebar.jsx';

vi.mock('../hooks/useAuth.js', () => ({ useAuth: () => ({ usuario: { nombreVisible: 'Fabri', disponibilidad: 'EN_LINEA' } }) }));
vi.mock('../hooks/useFriends.js', () => ({ useFriends: () => ({ recibidas: [] }) }));
vi.mock('../context/ConversationsContext.jsx', () => ({ useConversations: () => ({ items: [] }) }));
vi.mock('../context/CommunitiesContext.jsx', () => ({ useCommunities: () => ({ items: [] }) }));

it('muestra el cartel vacío debajo de cada fila fija', () => {
  render(<MemoryRouter initialEntries={['/']}><Sidebar /></MemoryRouter>);
  expect(screen.getByText('No tenés conversaciones ni comunidades')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('tab', { name: 'Comunidades' }));
  const fila = screen.getByRole('link', { name: /^Comunidades/ });
  const cartel = screen.getByText('No tenés comunidades');
  expect(fila.compareDocumentPosition(cartel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Personas' }));
  const amigos = screen.getByRole('link', { name: /Amigos/ });
  expect(amigos.compareDocumentPosition(screen.getByText('No tenés conversaciones')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});
