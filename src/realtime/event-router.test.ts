import { describe, expect, it, vi } from 'vitest';
import { sampleNftUpdatedEvent, sampleOrderUpdatedEvent } from '@/test/contract-samples';
import { createDedupe } from './dedupe';
import { createEventRouter, type DropReason } from './event-router';
import { createVersionGuard } from './version-guard';

function setup(userId: string | null = 'u-ana') {
  const drops: DropReason[] = [];
  const router = createEventRouter({
    dedupe: createDedupe(),
    versionGuard: createVersionGuard(),
    getUserId: () => userId,
    onDrop: (reason) => drops.push(reason),
  });
  router.setEpoch(1);
  const nft = vi.fn();
  const order = vi.fn();
  router.subscribe('nft.updated', nft);
  router.subscribe('order.updated', order);
  return { router, drops, nft, order };
}

describe('createEventRouter', () => {
  it('evento válido chega ao assinante do tipo', () => {
    const { router, nft, order } = setup();
    const event = sampleNftUpdatedEvent();
    expect(router.handleIncoming(event, 1)).toBe(true);
    expect(nft).toHaveBeenCalledWith(event);
    expect(order).not.toHaveBeenCalled();
  });

  it('evento fora do contrato é descartado', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { router, drops, nft } = setup();
    expect(router.handleIncoming({ type: 'nft.updated', version: 'x' }, 1)).toBe(false);
    expect(drops).toEqual(['contract']);
    expect(nft).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('evento de outro usuário é descartado', () => {
    const { router, drops, order } = setup('u-bruno');
    router.handleIncoming(sampleOrderUpdatedEvent(), 1);
    expect(drops).toEqual(['audience']);
    expect(order).not.toHaveBeenCalled();
  });

  it('evento de epoch anterior (sessão antiga) é descartado', () => {
    const { router, drops, nft } = setup();
    router.setEpoch(2);
    router.handleIncoming(sampleNftUpdatedEvent(), 1);
    expect(drops).toEqual(['epoch']);
    expect(nft).not.toHaveBeenCalled();
  });

  it('duplicata não chama o handler duas vezes', () => {
    const { router, drops, nft } = setup();
    const event = sampleNftUpdatedEvent();
    router.handleIncoming(event, 1);
    router.handleIncoming(structuredClone(event), 1);
    expect(nft).toHaveBeenCalledTimes(1);
    expect(drops).toEqual(['duplicate']);
  });

  it('evento antigo depois de um novo não regride', () => {
    const { router, drops, nft } = setup();
    router.handleIncoming(
      sampleNftUpdatedEvent({ id: '11111111-1111-4111-8111-111111111111', version: 5 }),
      1,
    );
    router.handleIncoming(
      sampleNftUpdatedEvent({ id: '22222222-2222-4222-8222-222222222222', version: 4 }),
      1,
    );
    expect(nft).toHaveBeenCalledTimes(1);
    expect(drops).toEqual(['stale']);
  });

  it('assinatura devolve cleanup', () => {
    const { router, nft } = setup();
    const extra = vi.fn();
    const off = router.subscribe('nft.updated', extra);
    expect(router.handlerCount()).toBe(3);
    off();
    expect(router.handlerCount()).toBe(2);
    router.handleIncoming(sampleNftUpdatedEvent(), 1);
    expect(extra).not.toHaveBeenCalled();
    expect(nft).toHaveBeenCalled();
  });
});
