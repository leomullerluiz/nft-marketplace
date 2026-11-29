import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { AvatarUploader } from './avatar-uploader';

function setup(src: string | null = null) {
  const props = { onSelect: vi.fn(), onRemove: vi.fn() };
  const utils = render(<AvatarUploader src={src} name="Ana Lima" {...props} />);
  return { ...utils, ...props, user: userEvent.setup({ applyAccept: false }) };
}

const input = () => screen.getByLabelText('Alterar foto');

describe('AvatarUploader', () => {
  it('input de arquivo com rótulo e dica de formato', () => {
    setup();
    expect(input()).toHaveAttribute('type', 'file');
    expect(input()).toHaveAccessibleDescription('PNG, JPG ou WebP, até 2 MB.');
    expect(screen.getByText('AL')).toBeInTheDocument();
  });

  it('rejeita tipo e tamanho no cliente, com mensagem', async () => {
    const { user, onSelect } = setup();
    await user.upload(input(), new File(['gif'], 'x.gif', { type: 'image/gif' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Use uma imagem PNG, JPG ou WebP');
    await user.upload(
      input(),
      new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'x.png', { type: 'image/png' }),
    );
    expect(screen.getByRole('alert')).toHaveTextContent('A imagem pode ter no máximo 2 MB');
    expect(onSelect).not.toHaveBeenCalled();
    expect(input()).toHaveAttribute('aria-invalid', 'true');
  });

  it('arquivo válido chama onSelect', async () => {
    const { user, onSelect } = setup();
    const file = new File(['png'], 'x.png', { type: 'image/png' });
    await user.upload(input(), file);
    expect(onSelect).toHaveBeenCalledWith(file);
  });

  it('Remover chama o callback (desabilitado sem foto)', async () => {
    const { user, onRemove, rerender } = setup();
    expect(screen.getByRole('button', { name: 'Remover foto' })).toBeDisabled();
    rerender(
      <AvatarUploader
        src="data:image/png;base64,AA=="
        name="Ana Lima"
        onSelect={vi.fn()}
        onRemove={onRemove}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Remover foto' }));
    expect(onRemove).toHaveBeenCalled();
  });

  it('sem violações de acessibilidade', async () => {
    const { container } = setup();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('AvatarUploader (sem foto após remover)', () => {
  it('volta às iniciais quando a imagem é removida', () => {
    const { rerender } = render(
      <AvatarUploader
        src="data:image/png;base64,AA=="
        name="Ana Lima"
        onSelect={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    rerender(<AvatarUploader src={null} name="Ana Lima" onSelect={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText('AL')).toBeInTheDocument();
  });
});
