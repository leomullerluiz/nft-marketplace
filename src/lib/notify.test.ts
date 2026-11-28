import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import { subscribeAnnouncements } from './announce';
import { createUuid } from './ids';
import { notify } from './notify';

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    warning: vi.fn(),
    dismiss: vi.fn(),
  },
}));

describe('notify', () => {
  it.each(['success', 'error', 'info', 'warning'] as const)('%s mostra toast com ação', (kind) => {
    const onClick = vi.fn();
    notify[kind]('Mensagem', {
      description: 'Detalhe',
      id: 'x',
      action: { label: 'Desfazer', onClick },
    });
    expect(toast[kind]).toHaveBeenCalledWith('Mensagem', {
      description: 'Detalhe',
      id: 'x',
      action: { label: 'Desfazer', onClick },
    });
  });

  it('sem opções', () => {
    notify.success('Salvo');
    expect(toast.success).toHaveBeenCalledWith('Salvo', {
      description: undefined,
      id: undefined,
      action: undefined,
    });
  });

  it('announce vai só para o LiveRegion, sem toast', () => {
    const listener = vi.fn();
    const off = subscribeAnnouncements(listener);
    notify.announce('60 NFTs encontrados');
    notify.announce('Pagamento recusado', 'assertive');
    expect(listener.mock.calls.map(([a]) => [a.message, a.politeness])).toEqual([
      ['60 NFTs encontrados', 'polite'],
      ['Pagamento recusado', 'assertive'],
    ]);
    expect(toast.info).not.toHaveBeenCalled();
    off();
  });

  it('dismiss', () => {
    notify.dismiss('x');
    expect(toast.dismiss).toHaveBeenCalledWith('x');
  });
});

describe('createUuid', () => {
  const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  it('gera uuid v4 único', () => {
    const ids = new Set(Array.from({ length: 100 }, createUuid));
    expect(ids.size).toBe(100);
    for (const id of ids) expect(id).toMatch(UUID_V4);
  });

  it('funciona sem crypto.randomUUID (contexto http não seguro)', () => {
    const original = globalThis.crypto.randomUUID;
    Object.defineProperty(globalThis.crypto, 'randomUUID', {
      value: undefined,
      configurable: true,
    });
    try {
      expect(createUuid()).toMatch(UUID_V4);
    } finally {
      Object.defineProperty(globalThis.crypto, 'randomUUID', {
        value: original,
        configurable: true,
      });
    }
  });
});
