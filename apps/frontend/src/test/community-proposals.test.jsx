import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router';
import CreateCommunityWizard from '../components/communities/CreateCommunityWizard.jsx';
import * as service from '../services/communitiesService.js';

const { remember, markSaved } = vi.hoisted(() => ({ remember: vi.fn(), markSaved: vi.fn() }));
// En jsdom la imagen no carga: el recorte se confirma solo con el mismo archivo.
vi.mock('../components/ui/ImageCropper.jsx', async () => { const { useEffect } = await import('react'); return { default: ({ file, onConfirm }) => { useEffect(() => { onConfirm(file); }, []); return null; } }; });
vi.mock('../context/CommunitiesContext.jsx', () => ({ useCommunities: () => ({ remember, removed: new Set() }) }));
vi.mock('../context/UnsavedChangesContext.jsx', () => ({ useUnsavedChanges: () => ({ guard: fn => fn(), markSaved }) }));
vi.mock('../services/communitiesService.js', () => ({ suggestCommunity: vi.fn(), refineCommunity: vi.fn(), confirmCommunityDraft: vi.fn(), uploadCommunityImage: vi.fn() }));
const draft = (nombre = 'Club de estudio') => ({ nombre, tipo: 'PRIVADA', canales: [
  { nombre: 'consultas', tipo: 'TEXTO', privado: false, permisosGlobales: ['ESCRIBIR'] },
  { nombre: 'estudio', tipo: 'VOZ', privado: false, permisosGlobales: ['HABLAR'] },
], roles: [{ nombre: 'Estudiantes', permisos: ['ESCRIBIR'] }] });
const proposals = () => [{ variante: 'SIMPLE', ...draft('Club simple') }, { variante: 'EQUILIBRADA', ...draft() }, { variante: 'COMPLETA', ...draft('Club completo') }];
const community = { id: 51, nombre: 'Club de estudio', tipo: 'PRIVADA', miRol: 'PROPIETARIO' };
function show() {
  render(<MemoryRouter initialEntries={['/comunidades/nueva']}><Routes>
    <Route path="/comunidades/nueva" element={<CreateCommunityWizard />} />
    <Route path="/comunidades/:id" element={<p>Comunidad abierta</p>} />
    <Route path="/comunidades" element={<p>Listado de comunidades</p>} />
  </Routes></MemoryRouter>);
}
const click = (name) => fireEvent.click(screen.getByRole('button', { name }));
const pick = async (name) => fireEvent.click(await screen.findByRole('radio', { name }));
async function answer(finalidad = 'Estudio', tamano = '2 a 10', modo = 'Mitad y mitad') {
  click(/Con IA/);
  await pick(finalidad); await pick(tamano); await pick(modo);
  await screen.findByText('¿Algo más?');
}
async function toBuild() {
  show(); await answer(); click('Proponer con IA');
  await screen.findByText('Club simple'); click('Usar esta');
  await screen.findByLabelText('Nombre del canal 1');
}
beforeEach(() => {
  vi.clearAllMocks();
  service.suggestCommunity.mockResolvedValue({ propuestas: proposals() });
  service.confirmCommunityDraft.mockResolvedValue({ comunidad: community });
  service.uploadCommunityImage.mockResolvedValue({ comunidad: { ...community, imagenUrl: 'x' } });
});
it('las preguntas van de a una y proponer no crea nada', async () => {
  show(); await answer('Juegos', '10 a 50', 'Más voz');
  fireEvent.change(screen.getByLabelText('Algo más'), { target: { value: 'Jugamos de noche' } });
  click('Proponer con IA');
  await screen.findByText('Club completo');
  expect(service.suggestCommunity).toHaveBeenCalledWith({ finalidad: 'JUEGOS', tamano: 'MEDIANA', modo: 'VOZ', tipo: 'PRIVADA', detalle: 'Jugamos de noche' });
  expect(screen.getByRole('radio', { name: /Equilibrada/ })).toHaveAttribute('aria-checked', 'true');
  expect(service.confirmCommunityDraft).not.toHaveBeenCalled();
});
it('otro pide explicar para qué es', async () => {
  show(); click(/Con IA/); await pick('Otro');
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
  fireEvent.change(screen.getByRole('textbox', { name: 'Para qué es' }), { target: { value: 'Banda de rock' } });
  click('Siguiente'); await pick('2 a 10'); await pick('Más voz');
  await screen.findByText('¿Algo más?'); click('Proponer con IA');
  await screen.findByText('Club simple');
  expect(service.suggestCommunity).toHaveBeenCalledWith({ finalidad: 'OTRO', otraFinalidad: 'Banda de rock', tamano: 'CHICA', modo: 'VOZ', tipo: 'PRIVADA' });
});
it('ajusta canales y roles y crea exactamente lo revisado', async () => {
  await toBuild();
  fireEvent.keyDown(screen.getByRole('button', { name: /Mover canal 1/ }), { key: 'ArrowDown' });
  fireEvent.click(screen.getByLabelText('Privado: canal 1'));
  click('Agregar canal');
  fireEvent.change(screen.getByLabelText('Nombre del canal 3'), { target: { value: 'recursos' } });
  click('Pasar recursos a voz');
  click('Quitar rol 1');
  click('Seguir');
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Grupo revisado' } });
  fireEvent.click(screen.getByRole('radio', { name: /^Pública/ }));
  click('Crear comunidad');
  await screen.findByText('Listo, Club de estudio ya existe');
  const sent = service.confirmCommunityDraft.mock.calls[0][0];
  expect(sent.clave).toMatch(/^[a-f0-9-]{36}$/);
  expect(sent.borrador).toEqual({ nombre: 'Grupo revisado', tipo: 'PUBLICA', roles: [], canales: [
    { nombre: 'estudio', tipo: 'VOZ', privado: true, permisosGlobales: [] },
    { nombre: 'consultas', tipo: 'TEXTO', privado: false, permisosGlobales: ['ESCRIBIR'] },
    { nombre: 'recursos', tipo: 'VOZ', privado: false, permisosGlobales: ['HABLAR'] },
  ] });
  expect(remember).toHaveBeenCalledWith(community); expect(markSaved).toHaveBeenCalled();
  click('Ir a la comunidad'); await screen.findByText('Comunidad abierta');
});
it('no deja seguir con nombres repetidos', async () => {
  await toBuild();
  fireEvent.change(screen.getByLabelText('Nombre del canal 2'), { target: { value: 'Consultas' } });
  click('Seguir');
  expect(screen.getByText('Hay canales con el mismo nombre.')).toBeInTheDocument();
});
it('pedir un cambio manda el borrador y deshacer lo vuelve atrás', async () => {
  service.refineCommunity.mockResolvedValue({ resumen: 'Sumé un canal de voz para jugar.', propuesta: { ...draft(), canales: [...draft().canales, { nombre: 'juegos', tipo: 'VOZ', privado: false, permisosGlobales: ['HABLAR'] }] } });
  await toBuild();
  fireEvent.change(screen.getByLabelText('Pedile un cambio'), { target: { value: 'Más canales de voz' } });
  click('Pedir');
  await screen.findByDisplayValue('juegos');
  expect(service.refineCommunity).toHaveBeenCalledWith({ borrador: draft(), pedido: 'Más canales de voz' });
  expect(screen.getByText('Sumé un canal de voz para jugar.')).toBeInTheDocument();
  expect(screen.getByText(/\+.*juegos/)).toBeInTheDocument();
  click('Deshacer');
  await waitFor(() => expect(screen.queryByDisplayValue('juegos')).not.toBeInTheDocument());
  expect(screen.getByText('Deshecho')).toBeInTheDocument();
});
it('volver a propuestas y elegir la misma conserva lo armado; otra arranca de cero', async () => {
  service.refineCommunity.mockResolvedValue({ resumen: 'Sumé juegos.', propuesta: { ...draft(), canales: [...draft().canales, { nombre: 'juegos', tipo: 'VOZ', privado: false, permisosGlobales: ['HABLAR'] }] } });
  await toBuild();
  fireEvent.change(screen.getByLabelText('Pedile un cambio'), { target: { value: 'Sumá juegos' } });
  click('Pedir'); await screen.findByDisplayValue('juegos');
  click('Atrás'); click('Usar esta');
  expect(screen.getByDisplayValue('juegos')).toBeInTheDocument();
  expect(screen.getByText('Sumé juegos.')).toBeInTheDocument();
  click('Atrás'); fireEvent.click(screen.getByRole('radio', { name: /Simple/ })); click('Usar esta');
  expect(screen.queryByDisplayValue('juegos')).not.toBeInTheDocument();
  expect(screen.queryByText('Sumé juegos.')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Nombre del rol 1')).toHaveValue('Estudiantes');
});
it('si la IA no cambia nada lo dice y no toca el borrador', async () => {
  service.refineCommunity.mockResolvedValue({ resumen: 'No puedo dar permisos de administración.', propuesta: draft() });
  await toBuild();
  fireEvent.change(screen.getByLabelText('Pedile un cambio'), { target: { value: 'Que todos sean admin' } });
  click('Pedir');
  await screen.findByText('No puedo dar permisos de administración.');
  expect(screen.getByRole('button', { name: 'Deshacer' })).toBeDisabled();
});
it('reordena canales arrastrando', async () => {
  await toBuild();
  const rows = () => screen.getAllByLabelText(/Nombre del canal/).map(i => i.closest('.ccm-row'));
  fireEvent.pointerDown(screen.getByRole('button', { name: /Mover canal 2/ }));
  fireEvent.dragStart(rows()[1]); fireEvent.dragEnter(rows()[0]); fireEvent.dragEnd(rows()[0]);
  expect(screen.getByLabelText('Nombre del canal 1')).toHaveValue('estudio');
});
it('sin saldo muestra el aviso y permite armarla a mano', async () => {
  service.suggestCommunity.mockRejectedValue(Object.assign(new Error('Generación con IA no disponible'), { status: 503, code: 'AI_UNAVAILABLE' }));
  show(); await answer(); click('Proponer con IA');
  await screen.findByText('Generación con IA no disponible');
  expect(screen.queryByRole('button', { name: 'Reintentar' })).not.toBeInTheDocument();
  click('Armarla a mano');
  expect(screen.getByLabelText('Nombre del canal 1')).toHaveValue('general');
});
it('a mano usa el mismo armado, sin IA, y crea con imagen', async () => {
  show(); click(/La armo yo/);
  expect(screen.queryByLabelText('Pedile un cambio')).not.toBeInTheDocument();
  click('Agregar canal');
  fireEvent.change(screen.getByLabelText('Nombre del canal 2'), { target: { value: 'charla' } });
  click('Seguir');
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Mi grupo' } });
  const file = new File(['x'], 'logo.png', { type: 'image/png' });
  fireEvent.change(screen.getByLabelText('Elegir imagen'), { target: { files: [file] } });
  click('Crear comunidad');
  await screen.findByText('Listo, Club de estudio ya existe');
  expect(service.suggestCommunity).not.toHaveBeenCalled();
  expect(service.confirmCommunityDraft.mock.calls[0][0].borrador).toEqual({ nombre: 'Mi grupo', tipo: 'PRIVADA', roles: [], canales: [
    { nombre: 'general', tipo: 'TEXTO', privado: false, permisosGlobales: ['ESCRIBIR'] },
    { nombre: 'charla', tipo: 'TEXTO', privado: false, permisosGlobales: ['ESCRIBIR'] },
  ] });
  expect(service.uploadCommunityImage).toHaveBeenCalledWith(51, file);
});
it('rechaza imágenes inválidas y avisa si la imagen falla después de crear', async () => {
  service.uploadCommunityImage.mockRejectedValue(Object.assign(new Error('bloqueada'), { code: 'IMAGE_BLOCKED' }));
  show(); click(/La armo yo/); click('Seguir');
  fireEvent.change(screen.getByLabelText('Elegir imagen'), { target: { files: [new File(['x'], 'a.gif', { type: 'image/gif' })] } });
  expect(screen.getByText('Elegí una imagen JPG, PNG o WebP de hasta 10 MB.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Elegir imagen'), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
  fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Mi grupo' } });
  click('Crear comunidad');
  await screen.findByText(/La imagen no pasó la revisión/);
  expect(service.confirmCommunityDraft).toHaveBeenCalledTimes(1);
});
it('una respuesta perdida permite reintentar el mismo envío sin duplicarlo', async () => {
  service.confirmCommunityDraft.mockRejectedValueOnce(Object.assign(new Error('Sin conexión'), { status: 0 })).mockResolvedValue({ comunidad: community });
  await toBuild(); click('Seguir'); click('Crear comunidad');
  await screen.findByText('Sin conexión');
  expect(screen.getByLabelText('Nombre')).toBeDisabled();
  click('Reintentar creación'); await screen.findByText('Listo, Club de estudio ya existe');
  expect(service.confirmCommunityDraft.mock.calls[1][0]).toEqual(service.confirmCommunityDraft.mock.calls[0][0]);
});
