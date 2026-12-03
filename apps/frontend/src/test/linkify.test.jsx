import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';
import { linkify } from '../components/chat/InviteEmbed.jsx';

it('los enlaces del mensaje se pueden abrir en otra pestaña', () => {
  render(<MemoryRouter><p>{linkify('Mirá https://dialo.app/docs. y www.ejemplo.com @fabri')}</p></MemoryRouter>);
  const enlace = screen.getByRole('link', { name: 'https://dialo.app/docs' });
  expect(enlace).toHaveAttribute('href', 'https://dialo.app/docs');
  expect(enlace).toHaveAttribute('target', '_blank');
  expect(screen.getByRole('link', { name: 'www.ejemplo.com' })).toHaveAttribute('href', 'https://www.ejemplo.com');
  expect(screen.getByText('@fabri').tagName).toBe('MARK');
});
