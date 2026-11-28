import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Input } from './input';
import { Label } from './label';

describe('Label', () => {
  it('required mostra o asterisco em Coral, oculto para leitores de tela', () => {
    render(<Label required>E-mail</Label>);
    const asterisk = screen.getByText('*');
    expect(asterisk).toHaveAttribute('aria-hidden', 'true');
    expect(asterisk).toHaveClass('text-coral');
  });

  it('o asterisco não entra no nome acessível do campo', () => {
    render(
      <>
        <Label htmlFor="email" required>
          E-mail
        </Label>
        <Input id="email" required aria-required="true" />
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'E-mail' });
    expect(input).toBeRequired();
  });

  it('sem required não renderiza asterisco', () => {
    render(<Label>Observação</Label>);
    expect(screen.queryByText('*')).not.toBeInTheDocument();
  });
});
