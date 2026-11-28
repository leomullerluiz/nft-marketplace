import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderHookWithProviders } from '@/test/render';
import { useNewsletterFacade } from './use-newsletter-facade';

describe('useNewsletterFacade', () => {
  it('inscreve e informa sucesso', async () => {
    const { result } = await renderHookWithProviders(() => useNewsletterFacade());
    expect(result.current).toMatchObject({ status: 'idle', errorMessage: null });
    await act(() => result.current.subscribe('ana@kurio.dev'));
    await waitFor(() => expect(result.current.status).toBe('success'));
  });

  it('erro do servidor vira mensagem para o campo, sem lançar', async () => {
    const { result } = await renderHookWithProviders(() => useNewsletterFacade());
    await act(() => result.current.subscribe('x'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.errorMessage).toEqual(expect.any(String));
    expect(result.current.errorMessage).not.toBe('');
  });
});
