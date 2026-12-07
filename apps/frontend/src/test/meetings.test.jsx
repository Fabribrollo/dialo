import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, expect, it, vi } from 'vitest';
import CommunityMeetings from '../components/communities/CommunityMeetings.jsx';
import MeetingSettings from '../components/communities/MeetingSettings.jsx';
import { contenidoDelAviso } from '../components/shell/NotificationToasts.jsx';
import * as service from '../services/meetingsService.js';

vi.mock('../hooks/useSocket.js', () => ({ useSocket: () => null }));
vi.mock('../services/communityRolesService.js', () => ({ getCommunityRoles: async () => ({ items: [{ id: 3, nombre: 'Equipo' }] }) }));
vi.mock('../services/meetingsService.js', () => ({
  getMeetings: vi.fn(), createMeeting: vi.fn(), updateMeeting: vi.fn(), cancelMeeting: vi.fn(),
  setMeetingAttendance: vi.fn(), getMeetingSettings: vi.fn(), saveMeetingSettings: vi.fn(),
}));

const comunidad = { id: 4, nombre: 'Club', miRol: 'INTEGRANTE' };
const reunion = (extra = {}) => ({
  id: 9, idComunidad: 4, titulo: 'Daily', descripcion: 'Traer avances', fechaInicio: '2030-03-14T21:00:00.000Z', fechaFin: '2030-03-14T22:00:00.000Z',
  duracionMinutos: 60, recordatorioMinutos: 15, canal: { id: 5, nombre: 'Sala' }, creador: { id: 1, nombreVisible: 'Ana' },
  audiencia: { todos: false, roles: ['MODERADOR'], rolesPersonalizados: [{ id: 3, nombre: 'Equipo' }] },
  asistentes: 2, miAsistencia: null, enCurso: false, puedoEditar: false, ...extra,
});
const view = () => render(<MemoryRouter><CommunityMeetings comunidad={comunidad} canales={[{ id: 5, nombre: 'Sala', tipo: 'VOZ' }, { id: 6, nombre: 'general', tipo: 'TEXTO' }]} /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  service.setMeetingAttendance.mockResolvedValue({ reunion: reunion({ miAsistencia: true }) });
  service.createMeeting.mockResolvedValue({ reunion: reunion() });
});

it('muestra la reunion con su audiencia y permite confirmar asistencia', async () => {
  service.getMeetings.mockResolvedValue({ items: [reunion()], puedoAgendar: false });
  view();
  expect(await screen.findByText('Daily')).toBeInTheDocument();
  expect(screen.getByText('Moderador, Equipo')).toBeInTheDocument();
  expect(screen.getByText('2 confirmaron')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /Sala/ })).toHaveAttribute('href', '/comunidades/4/canales/5');
  expect(screen.queryByRole('button', { name: /Agendar/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Editar' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Voy/ }));
  await waitFor(() => expect(service.setMeetingAttendance).toHaveBeenCalledWith(4, 9, true));
});

it('agenda una reunion para un rol personalizado en un canal de voz', async () => {
  service.getMeetings.mockResolvedValue({ items: [], puedoAgendar: true });
  view();
  fireEvent.click(await screen.findByRole('button', { name: /Agendar/ }));
  fireEvent.change(screen.getByLabelText('Título'), { target: { value: '  Planificacion ' } });
  fireEvent.change(screen.getByLabelText('Fecha'), { target: { value: '2030-03-14' } });
  fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '18:30' } });
  fireEvent.change(screen.getByLabelText('Recordatorio'), { target: { value: '60' } });
  expect(screen.queryByRole('option', { name: 'general' })).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Canal de voz/), { target: { value: '5' } });
  fireEvent.click(screen.getByLabelText('Toda la comunidad'));
  fireEvent.click(await screen.findByLabelText('Equipo'));
  fireEvent.click(screen.getAllByRole('button', { name: 'Agendar' }).at(-1));
  await waitFor(() => expect(service.createMeeting).toHaveBeenCalledOnce());
  const [id, body] = service.createMeeting.mock.calls[0];
  expect(id).toBe(4);
  expect(body).toMatchObject({ titulo: 'Planificacion', recordatorioMinutos: 60, duracionMinutos: 60, idCanal: 5, audiencia: { todos: false, roles: [], rolesPersonalizados: [3] } });
  expect(body.fechaInicio).toBe(new Date('2030-03-14T18:30').toISOString());
  expect(await screen.findByText('Reunión agendada. Avisamos a los invitados.')).toBeInTheDocument();
});

it('los avisos de reunion explican el evento y llevan a la llamada al empezar', () => {
  const contexto = { nombre: 'Daily', comunidad: 'Club', idComunidad: 4, fechaInicio: '2030-03-14T21:00:00.000Z', canal: { id: 5, nombre: 'Sala' } };
  expect(contenidoDelAviso({ tipo: 'reunion', distincion: 'recordatorio', contexto })).toMatchObject({ titulo: 'La reunión empieza pronto', principal: 'Ver reunión' });
  expect(contenidoDelAviso({ tipo: 'reunion', distincion: 'inicio', contexto })).toMatchObject({ titulo: 'La reunión está empezando', principal: 'Unirme' });
  expect(contenidoDelAviso({ tipo: 'reunion', distincion: 'cancelada', contexto }).texto).toBe('Daily');
  expect(contenidoDelAviso({ tipo: 'reunion', distincion: 'nueva' }).principal).toBe('Entendido');
});

it('moderacion elige que roles pueden agendar', async () => {
  service.getMeetingSettings.mockResolvedValue({ roles: ['MODERADOR'], rolesPersonalizados: [], disponibles: [{ id: 3, nombre: 'Equipo' }] });
  service.saveMeetingSettings.mockResolvedValue({ roles: ['MODERADOR'], rolesPersonalizados: [3], disponibles: [{ id: 3, nombre: 'Equipo' }] });
  render(<MeetingSettings id={4} />);
  expect(await screen.findByLabelText('Moderador')).toBeChecked();
  expect(screen.getByLabelText('Admin')).toBeDisabled();
  fireEvent.click(screen.getByLabelText('Equipo'));
  fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
  await waitFor(() => expect(service.saveMeetingSettings).toHaveBeenCalledWith(4, { roles: ['MODERADOR'], rolesPersonalizados: [3] }));
  expect(await screen.findByText('Permisos de reuniones guardados')).toBeInTheDocument();
});
