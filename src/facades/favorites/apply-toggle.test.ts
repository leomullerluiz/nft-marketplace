import { describe, expect, it } from 'vitest';
import type { FavoritesResponse } from '@/contracts';
import { sampleNftSummary } from '@/test/contract-samples';
import { applyToggle } from './apply-toggle';

const EMERALD = sampleNftSummary();
const SAGE = sampleNftSummary({ id: 'sage-nomad-009', name: 'Sage Nomad #009' });

describe('applyToggle', () => {
  it('adiciona sem duplicar (e inclui o card quando disponível)', () => {
    const start: FavoritesResponse = { nftIds: [EMERALD.id], items: [EMERALD] };
    const added = applyToggle(start, SAGE.id, true, SAGE);
    expect(added).toEqual({ nftIds: [EMERALD.id, SAGE.id], items: [EMERALD, SAGE] });
    expect(applyToggle(added, SAGE.id, true, SAGE)).toEqual(added);
  });

  it('remove id e card', () => {
    const start: FavoritesResponse = { nftIds: [EMERALD.id, SAGE.id], items: [EMERALD, SAGE] };
    expect(applyToggle(start, EMERALD.id, false)).toEqual({ nftIds: [SAGE.id], items: [SAGE] });
  });

  it('não muta o objeto original', () => {
    const start: FavoritesResponse = { nftIds: [EMERALD.id], items: [EMERALD] };
    const frozen = structuredClone(start);
    applyToggle(start, SAGE.id, true, SAGE);
    applyToggle(start, EMERALD.id, false);
    expect(start).toEqual(frozen);
  });

  it('sem estado anterior (cache vazio)', () => {
    expect(applyToggle(undefined, SAGE.id, true)).toEqual({ nftIds: [SAGE.id], items: [] });
    expect(applyToggle(undefined, SAGE.id, false)).toEqual({ nftIds: [], items: [] });
  });
});
