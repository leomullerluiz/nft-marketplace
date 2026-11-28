import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { AuthDialog, type AuthTab } from './auth-dialog';

const ok = async () => ({ ok: true as const });

/** Botão que abre o diálogo, como o "Entrar" do header. */
function Harness({ initialTab = 'entrar' as AuthTab, sessionExpired = false }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<AuthTab>(initialTab);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Entrar
      </button>
      <AuthDialog
        open={open}
        tab={tab}
        onTabChange={setTab}
        onClose={() => setOpen(false)}
        sessionExpired={sessionExpired}
        login={{ onSubmit: vi.fn(ok) }}
        signUp={{ onSubmit: vi.fn(ok) }}
      />
    </>
  );
}

async function openDialog(props: Parameters<typeof Harness>[0] = {}) {
  const user = userEvent.setup();
  const utils = render(<Harness {...props} />);
  const opener = screen.getByRole('button', { name: 'Entrar' });
  await user.click(opener);
  const dialog = await screen.findByRole('dialog');
  return { ...utils, user, opener, dialog };
}

describe('AuthDialog', () => {
  it('título e descrição ligados ao diálogo', async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveAccessibleName('Entrar');
    expect(dialog).toHaveAccessibleDescription(
      'Entre para gerenciar sua carteira, coleção e perfil de criador.',
    );
  });

  it('Esc fecha e devolve o foco ao botão que abriu', async () => {
    const { user, opener } = await openDialog();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('Tab fica preso no diálogo', async () => {
    const { user, dialog } = await openDialog();
    for (let step = 0; step < 15; step += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
    await user.tab({ shift: true });
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  it('abas Entrar | Criar conta trocam o formulário pelo teclado', async () => {
    const { user, dialog } = await openDialog();
    const entrar = within(dialog).getByRole('tab', { name: 'Entrar' });
    expect(entrar).toHaveAttribute('aria-selected', 'true');
    entrar.focus();
    await user.keyboard('{ArrowRight}');
    const criar = within(dialog).getByRole('tab', { name: 'Criar conta' });
    await waitFor(() => expect(criar).toHaveAttribute('aria-selected', 'true'));
    expect(criar).toHaveFocus();
    expect(within(dialog).getByRole('form', { name: 'Criar conta' })).toBeInTheDocument();
    expect(dialog).toHaveAccessibleName('Criar perfil de colecionador');
  });

  it('links do mobile trocam de tela', async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Crie uma conta' }));
    expect(within(dialog).getByRole('form', { name: 'Criar conta' })).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Entre' }));
    expect(within(dialog).getByRole('form', { name: 'Entrar' })).toBeInTheDocument();
  });

  it('"Voltar" (mobile) fecha', async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Voltar' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('aviso de sessão expirada acima do login', async () => {
    const { dialog } = await openDialog({ sessionExpired: true });
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Sua sessão expirou. Entre novamente para continuar de onde parou.',
    );
  });

  it('login social indisponível, sem simular sucesso', async () => {
    const { dialog } = await openDialog();
    for (const name of ['Google', 'Facebook']) {
      const button = within(dialog).getByRole('button', { name });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toHaveAccessibleDescription(/indisponível nesta demonstração/i);
    }
  });

  it('sem violações de acessibilidade', async () => {
    const { dialog } = await openDialog();
    expect(await axe(dialog)).toHaveNoViolations();
  });
});
