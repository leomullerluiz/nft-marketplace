import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from './input';

describe('Input', () => {
  it('usa a borda de campo acessível e o fundo de card', () => {
    render(<Input aria-label="Busca" />);
    expect(screen.getByRole('textbox')).toHaveClass('border-input-strong', 'bg-card');
  });

  it('estado inválido troca a borda para Error', () => {
    render(<Input aria-label="E-mail" aria-invalid="true" />);
    const input = screen.getByRole('textbox', { name: 'E-mail' });
    expect(input).toBeInvalid();
    expect(input.className).toContain('aria-[invalid=true]:border-destructive');
  });

  it('sem adorno renderiza só o input', () => {
    const { container } = render(<Input aria-label="Nome" />);
    expect(container.firstElementChild?.tagName).toBe('INPUT');
  });

  it('com adorno à direita reserva espaço para ele', () => {
    render(
      <Input
        aria-label="Senha"
        type="password"
        endAdornment={<button type="button">Mostrar senha</button>}
      />,
    );
    expect(screen.getByLabelText('Senha')).toHaveClass('pr-11');
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toBeInTheDocument();
  });
});
