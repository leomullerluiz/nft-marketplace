import { describe, expect, it, vi } from 'vitest';
import { announce, subscribeAnnouncements } from './announce';

describe('announce', () => {
  it('entrega a mensagem a todos os ouvintes com id crescente', () => {
    const a = vi.fn();
    const b = vi.fn();
    const offA = subscribeAnnouncements(a);
    const offB = subscribeAnnouncements(b);

    announce('Primeira');
    announce('Segunda', 'assertive');

    expect(a).toHaveBeenCalledTimes(2);
    expect(b).toHaveBeenCalledTimes(2);
    const [first] = a.mock.calls[0]!;
    const [second] = a.mock.calls[1]!;
    expect(first).toMatchObject({ message: 'Primeira', politeness: 'polite' });
    expect(second).toMatchObject({ message: 'Segunda', politeness: 'assertive' });
    expect(second.id).toBeGreaterThan(first.id);
    offA();
    offB();
  });

  it('ignora mensagens vazias e remove espaços nas pontas', () => {
    const listener = vi.fn();
    const off = subscribeAnnouncements(listener);
    announce('   ');
    announce('  Pedido confirmado  ');
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0]![0]).toMatchObject({ message: 'Pedido confirmado' });
    off();
  });

  it('para de entregar depois de cancelar a inscrição', () => {
    const listener = vi.fn();
    const off = subscribeAnnouncements(listener);
    off();
    announce('Ninguém ouve');
    expect(listener).not.toHaveBeenCalled();
  });
});
