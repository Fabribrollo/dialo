import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { CommunityHeader, CommunityMenu } from '../components/communities/CommunityNav.jsx';

vi.mock('../hooks/useChannels.js', () => ({ useChannels: () => ({ items: [{ id: 2, nombre: 'general', tipo: 'TEXTO', misPermisos: ['VER'] }] }) }));
vi.mock('../hooks/useCallParticipants.js', () => ({ useCallParticipants: () => ({ items: [] }) }));

const comunidad = { id: 4, nombre: 'Taller de Redes', tipo: 'PUBLICA', miRol: 'PROPIETARIO', imagenUrl: null, misPermisos: [] };

it('en una sección muestra su título y la tira de canales', () => {
  render(<MemoryRouter initialEntries={['/comunidades/4/integrantes']}><CommunityHeader comunidad={comunidad} /></MemoryRouter>);
  expect(screen.getByRole('heading', { name: 'Integrantes' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Texto general' })).toHaveAttribute('href', '/comunidades/4/canales/2');
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
});

it('el nombre de la comunidad abre el menú de secciones y marca la actual', () => {
  render(<MemoryRouter initialEntries={['/comunidades/4/roles']}><CommunityMenu comunidad={comunidad} /></MemoryRouter>);
  const boton = screen.getByRole('button', { name: /Taller de Redes/ });
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  fireEvent.click(boton);
  expect(boton).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getByRole('menuitem', { name: 'Roles' })).toHaveAttribute('aria-current', 'page');
  expect(screen.getByRole('menuitem', { name: 'Resumen' })).toHaveAttribute('href', '/comunidades/4');
  expect(screen.getByRole('menuitem', { name: 'Gestionar canales' })).toBeInTheDocument();
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
});

it('un integrante no ve las secciones de gestión', () => {
  render(<MemoryRouter initialEntries={['/comunidades/4']}><CommunityMenu comunidad={{ ...comunidad, miRol: 'INTEGRANTE' }} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /Taller de Redes/ }));
  expect(screen.queryByRole('menuitem', { name: 'Gestionar canales' })).not.toBeInTheDocument();
  expect(screen.queryByRole('menuitem', { name: 'Editar comunidad' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Integrantes' })).toBeInTheDocument();
});

it('un integrante sin permiso de roles no ve Roles en el menú', () => {
  render(<MemoryRouter initialEntries={['/comunidades/4']}><CommunityMenu comunidad={{ ...comunidad, miRol: 'INTEGRANTE' }} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: /Taller de Redes/ }));
  expect(screen.queryByRole('menuitem', { name: 'Roles' })).not.toBeInTheDocument();
  expect(screen.getByRole('menuitem', { name: 'Integrantes' })).toBeInTheDocument();
});
