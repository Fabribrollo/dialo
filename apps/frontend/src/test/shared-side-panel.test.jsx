import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import SharedSidePanel, { SharedToggle } from '../components/shell/SharedSidePanel.jsx';
import { RightPanelContext } from '../components/shell/RightPanel.jsx';

vi.mock('../hooks/useSocket.js', () => ({ useSocket: () => null }));
vi.mock('../services/api.js', () => ({ api: { get: async () => ({ items: [] }) } }));
beforeEach(() => { localStorage.clear(); window.matchMedia = () => ({ matches: true }); window.innerWidth = 1440; });

function view() {
  const slot = document.createElement('div');
  document.body.append(slot);
  return render(<RightPanelContext.Provider value={slot}>
    <SharedToggle />
    <SharedSidePanel canal={{ id: 2, nombre: 'general' }} miId={1} directorio={false} setDirectorio={() => {}} />
  </RightPanelContext.Provider>);
}

it('el panel se esconde y se vuelve a abrir desde el boton del encabezado', async () => {
  const { unmount } = view();
  expect(await screen.findByText('Compartido')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar panel de compartido', pressed: true }));
  expect(screen.queryByText('Compartido')).not.toBeInTheDocument();
  unmount();
  view();
  expect(screen.queryByText('Compartido')).not.toBeInTheDocument();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Mostrar panel de compartido' })));
  expect(await screen.findByText('Compartido')).toBeInTheDocument();
});

it('en pantallas angostas no muestra el boton porque no hay panel', () => {
  window.innerWidth = 1000;
  render(<SharedToggle />);
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
