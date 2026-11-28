import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import { AccountSidebar } from './account-sidebar';

describe('AccountSidebar', () => {
  it('marca a seção ativa e leva às telas de conta', async () => {
    await renderWithProviders(<AccountSidebar active="carteiras" />);
    expect(screen.getByRole('link', { name: 'Carteiras' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getAllByRole('link', { current: 'page' })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Atividade/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('mostra Sair só quando há ação', async () => {
    const onSignOut = vi.fn();
    const { user, rerender } = await renderWithProviders(<AccountSidebar active={null} />);
    expect(screen.queryByRole('button', { name: 'Sair' })).not.toBeInTheDocument();
    rerender(<AccountSidebar active={null} onSignOut={onSignOut} />);
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(onSignOut).toHaveBeenCalledOnce();
  });
});
