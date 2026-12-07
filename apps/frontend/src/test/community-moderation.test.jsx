import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import CommunityModerationPage from '../pages/CommunityModerationPage.jsx';
import { getCommunityModeration, previewRuleQuestion, replaceCommunityModeration } from '../services/communityModerationService.js';
import CommunityLayout from '../components/communities/CommunityLayout.jsx';

vi.mock('../hooks/useChannels.js', () => ({ useChannels: () => ({ items: [] }) }));
vi.mock('../services/api.js',()=>({api:{get:async()=>({items:[]})}}));
const detail = vi.hoisted(() => ({ current: null }));
vi.mock('../hooks/useCommunity.js', () => ({ useCommunity: () => detail.current }));
vi.mock('../pages/CommunityPage.jsx', () => ({ CommunityState: () => null, useLostCommunity: () => {} }));
vi.mock('../services/communityModerationService.js', () => ({
  getCommunityModeration: vi.fn(), replaceCommunityModeration: vi.fn(), previewRuleQuestion: vi.fn(),
}));

function renderPage(miRol = 'ADMIN') {
  detail.current = { comunidad: { id: 7, nombre: 'Dialo', miRol }, valid: true, lost: false, reload: vi.fn() };
  return render(<MemoryRouter initialEntries={['/comunidades/7/moderacion']}>
    <Routes><Route path="/comunidades/:id" element={<CommunityLayout />}><Route path="moderacion" element={<CommunityModerationPage />} /></Route></Routes>
  </MemoryRouter>);
}

beforeEach(() => {
  getCommunityModeration.mockResolvedValue({ moderacion: { activa: false, reglas: ['spam'], preguntas: { spam: '¿El mensaje es spam o publicidad repetida?' } } });
  previewRuleQuestion.mockReset();
  previewRuleQuestion.mockResolvedValue({ pregunta: '¿El mensaje habla de política?', generada: true });
});

it('muestra la configuración guardada', async () => {
  renderPage();
  expect(await screen.findByRole('button', { name: 'Quitar spam' })).toBeInTheDocument();
  expect(screen.getByLabelText('Moderar mensajes con IA')).not.toBeChecked();
  expect(getCommunityModeration).toHaveBeenCalledWith(7);
});

it('agrega una regla, activa la moderación y guarda la lista completa', async () => {
  replaceCommunityModeration.mockImplementation(async (id, body) => ({ moderacion: { ...body, reglas: body.reglas.map((r) => r.descripcion ?? r) } }));
  renderPage();
  await screen.findByRole('button', { name: 'Quitar spam' });
  fireEvent.click(screen.getByLabelText('Moderar mensajes con IA'));
  fireEvent.change(screen.getByLabelText('Nueva regla'), { target: { value: '  política  ' } });
  fireEvent.keyDown(screen.getByLabelText('Nueva regla'), { key: 'Enter' });
  expect(await screen.findByText('¿El mensaje habla de política?')).toBeInTheDocument();
  expect(previewRuleQuestion).toHaveBeenCalledWith(7, 'política', false);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await waitFor(() => expect(replaceCommunityModeration).toHaveBeenCalledWith(7, { activa: true, reglas: ['spam', { descripcion: 'política', pregunta: '¿El mensaje habla de política?' }] }));
  expect(await screen.findByText('Moderación guardada')).toBeInTheDocument();
});

it('no permite reglas repetidas y permite quitarlas', async () => {
  renderPage();
  await screen.findByRole('button', { name: 'Quitar spam' });
  fireEvent.change(screen.getByLabelText('Nueva regla'), { target: { value: 'SPAM' } });
  fireEvent.keyDown(screen.getByLabelText('Nueva regla'), { key: 'Enter' });
  expect(screen.getByRole('alert')).toHaveTextContent('Esa regla ya está en la lista.');
  fireEvent.click(screen.getByRole('button', { name: 'Quitar spam' }));
  expect(screen.queryByRole('button', { name: 'Quitar spam' })).not.toBeInTheDocument();
});

it('un integrante no ve el formulario ni consulta la configuración', () => {
  renderPage('INTEGRANTE');
  expect(screen.getByText(/Necesitás el permiso Configurar moderación/)).toBeInTheDocument();
  expect(getCommunityModeration).not.toHaveBeenCalled();
});

it('muestra cómo entiende la IA cada regla y permite regenerarla', async () => {
  previewRuleQuestion.mockResolvedValue({ pregunta: '¿El mensaje ofrece productos o se repite?', generada: true });
  replaceCommunityModeration.mockImplementation(async (id, body) => ({ moderacion: { ...body, reglas: ['spam'] } }));
  renderPage();
  expect(await screen.findByText('¿El mensaje es spam o publicidad repetida?')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Regenerar spam' }));
  expect(await screen.findByText('¿El mensaje ofrece productos o se repite?')).toBeInTheDocument();
  expect(previewRuleQuestion).toHaveBeenCalledWith(7, 'spam', true);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await waitFor(() => expect(replaceCommunityModeration).toHaveBeenCalledWith(7, { activa: false, reglas: [{ descripcion: 'spam', pregunta: '¿El mensaje ofrece productos o se repite?' }] }));
});

it('borrar con el campo vacío no quita reglas', async () => {
  renderPage();
  await screen.findByRole('button', { name: 'Quitar spam' });
  fireEvent.keyDown(screen.getByLabelText('Nueva regla'), { key: 'Backspace' });
  expect(screen.getByRole('button', { name: 'Quitar spam' })).toBeInTheDocument();
});
