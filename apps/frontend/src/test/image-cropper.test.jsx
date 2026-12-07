import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import ImageCropper from '../components/ui/ImageCropper.jsx';

let draw;
beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:foto');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
  draw = vi.fn();
  HTMLCanvasElement.prototype.getContext = () => ({ drawImage: draw });
  HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new Blob(['x'], { type: 'image/jpeg' })); };
});
afterEach(() => vi.restoreAllMocks());

function cargar(w, h) {
  const img = document.querySelector('.crop-frame img');
  Object.defineProperty(img, 'naturalWidth', { value: w });
  Object.defineProperty(img, 'naturalHeight', { value: h });
  fireEvent.load(img);
}

it('recorta la parte elegida de la portada y devuelve un jpg', async () => {
  const onConfirm = vi.fn();
  render(<ImageCropper file={new File(['x'], 'playa.png', { type: 'image/png' })} aspect={3} ancho={1500} titulo="Ajustar portada" onCancel={() => {}} onConfirm={onConfirm} />);
  cargar(1200, 800);
  const marco = screen.getByRole('application');
  // Arranca centrada: escala 0.25, la imagen mide 300x200 y el marco 300x100.
  fireEvent.keyDown(marco, { key: 'ArrowDown', shiftKey: true });
  fireEvent.click(screen.getByRole('button', { name: 'Usar imagen' }));
  await waitFor(() => expect(onConfirm).toHaveBeenCalledOnce());
  const archivo = onConfirm.mock.calls[0][0];
  expect(archivo.name).toBe('playa.jpg');
  expect(archivo.type).toBe('image/jpeg');
  const [, sx, sy, sw, sh, , , dw, dh] = draw.mock.calls[0];
  expect([sx, sw, sh]).toEqual([0, 1200, 400]);
  expect(sy).toBe(360);
  expect([dw, dh]).toEqual([1200, 400]);
});

it('la foto de perfil tiene guia redonda y se puede cancelar', () => {
  const onCancel = vi.fn();
  render(<ImageCropper file={new File(['x'], 'yo.jpg', { type: 'image/jpeg' })} redondo onCancel={onCancel} onConfirm={() => {}} />);
  expect(document.querySelector('.crop-round')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  expect(onCancel).toHaveBeenCalled();
});
