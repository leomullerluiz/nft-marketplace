import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { FavoriteButton } from './favorite-button';

function Toggle({ variant }: { variant?: 'icon' | 'labeled' }) {
  const [pressed, setPressed] = useState(false);
  return (
    <FavoriteButton
      nftName="Emerald Ape #042"
      pressed={pressed}
      variant={variant}
      onToggle={() => setPressed((value) => !value)}
    />
  );
}

describe('FavoriteButton', () => {
  it('ícone: aria-pressed alterna e o nome muda', async () => {
    const user = userEvent.setup();
    render(<Toggle />);
    const button = screen.getByRole('button', { name: 'Favoritar Emerald Ape #042' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(button).toHaveAccessibleName('Remover Emerald Ape #042 dos favoritos');
  });

  it('com texto: "Favoritar" → "Favoritado" (não só cor)', async () => {
    const user = userEvent.setup();
    const { container } = render(<Toggle variant="labeled" />);
    await user.click(screen.getByRole('button', { name: 'Favoritar' }));
    expect(screen.getByRole('button', { name: 'Favoritado' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it('pendente expõe aria-busy sem bloquear o clique', () => {
    render(<FavoriteButton nftName="X" pressed pending onToggle={() => {}} />);
    const button = screen.getByRole('button');
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(button).toBeEnabled();
  });
});
