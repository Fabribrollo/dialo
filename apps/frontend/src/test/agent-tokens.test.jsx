import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';
import AgentTokens from '../components/AgentTokens.jsx';

const m = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('../services/api.js', () => ({ api: { get: m.get, post: m.post, delete: m.delete } }));

const agente = { id: 1, nombre: 'Claude', permiso: 'leer', estado: 'activo', fechaCreacion: '2026-12-01T00:00:00Z', fechaExpiracion: '2026-12-31T00:00:00Z', fechaUltimoUso: null };

beforeEach(() => {
  m.get.mockReset().mockResolvedValue({ agentes: [agente] });
  m.post.mockReset();
  m.delete.mockReset().mockResolvedValue(null);
  HTMLDialogElement.prototype.showModal ??= function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close ??= function () { this.removeAttribute('open'); };
});

test('lista los agentes y muestra el token una sola vez al crearlo', async () => {
  m.post.mockResolvedValue({ agente: { ...agente, id: 2, nombre: 'Bot', permiso: 'enviar' }, token: 'dialo_secreto' });
  render(<AgentTokens />);
  expect(await screen.findByText('Claude')).toBeTruthy();
  expect(screen.getByText(/Solo lee/)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Conectar agente/ }));
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Bot' } });
  fireEvent.click(screen.getByRole('tab', { name: 'Leer y enviar' }));
  fireEvent.click(screen.getByRole('switch', { name: /Incluir chats privados/ }));
  fireEvent.click(screen.getByRole('tab', { name: 'Sin vencimiento' }));
  fireEvent.click(screen.getByRole('button', { name: 'Crear token' }));
  await waitFor(() => expect(m.post).toHaveBeenCalled());
  expect(m.post).toHaveBeenCalledWith('/users/me/agentes', { nombre: 'Bot', permiso: 'enviar', privados: true, dias: null });
  expect(await screen.findByText('dialo_secreto')).toBeTruthy();
  expect(screen.getByLabelText('configuración').textContent).toContain('Authorization: Bearer dialo_secreto');
  fireEvent.click(screen.getByRole('button', { name: 'Listo' }));
  expect(screen.queryByText('dialo_secreto')).toBeNull();
  expect(screen.getByText('Bot')).toBeTruthy();
});

test('revocar saca al agente de la lista', async () => {
  render(<AgentTokens />);
  fireEvent.click(await screen.findByRole('button', { name: 'Revocar' }));
  const dialogo = screen.getByRole('dialog', { name: /Revocar a Claude/ });
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Revocar' }));
  expect(m.delete).toHaveBeenCalledWith('/users/me/agentes/1');
  await waitFor(() => expect(screen.queryByText('Claude')).toBeNull());
});
