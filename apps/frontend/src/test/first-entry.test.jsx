import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { expect, it, vi } from 'vitest';
import FirstSteps, { codigoDeEnlace } from '../components/shell/FirstSteps.jsx';

vi.mock('../context/CommunitiesContext.jsx', () => ({ useCommunities: () => ({ items: [] }) }));

it('saca el código de un enlace o de un código suelto', () => {
  expect(codigoDeEnlace('https://dialo.app/invitacion/Ab3_x-9?x=1')).toBe('Ab3_x-9');
  expect(codigoDeEnlace('  Ab3x9 ')).toBe('Ab3x9');
  expect(codigoDeEnlace('https://otro.com/cualquier cosa')).toBeNull();
});

it('muestra las tres opciones y lleva a la invitación pegada', () => {
  render(<MemoryRouter><Routes>
    <Route path="/" element={<FirstSteps />} />
    <Route path="/invitacion/:codigo" element={<p>Invitación abierta</p>} />
  </Routes></MemoryRouter>);
  expect(screen.getByText('Elegí por dónde arrancar.')).toBeInTheDocument();
  expect(screen.getByText('Buscá a tu gente')).toBeInTheDocument();
  expect(screen.getByText('Crear comunidad')).toBeInTheDocument();
  const campo = screen.getByLabelText('Enlace de invitación');
  fireEvent.change(campo, { target: { value: 'no es un enlace' } });
  fireEvent.click(screen.getByRole('button', { name: 'Unirme' }));
  expect(screen.getByRole('alert')).toHaveTextContent('no es una invitación');
  fireEvent.change(campo, { target: { value: 'http://localhost:5173/invitacion/abc123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Unirme' }));
  expect(screen.getByText('Invitación abierta')).toBeInTheDocument();
});

it('busca a la persona escrita en Amigos', () => {
  function Amigos() {
    const { state } = useLocation();
    return <p>Buscando {state.busqueda}</p>;
  }
  render(<MemoryRouter><Routes>
    <Route path="/" element={<FirstSteps />} />
    <Route path="/amigos" element={<Amigos />} />
  </Routes></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Usuario'), { target: { value: ' mica ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Buscar' }));
  expect(screen.getByText('Buscando mica')).toBeInTheDocument();
});
