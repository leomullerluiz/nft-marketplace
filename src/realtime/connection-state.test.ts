import { describe, expect, it, vi } from 'vitest';
import { createConnectionState } from './connection-state';

describe('createConnectionState', () => {
  it('começa em "connecting" e avisa só quando muda', () => {
    const state = createConnectionState();
    const listener = vi.fn();
    const unsubscribe = state.subscribe(listener);
    expect(state.get()).toBe('connecting');
    state.set('connecting');
    expect(listener).not.toHaveBeenCalled();
    state.set('connected');
    expect(state.get()).toBe('connected');
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    state.set('offline');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('aceita estado inicial', () => {
    expect(createConnectionState('offline').get()).toBe('offline');
  });
});
