import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, expect } from 'vitest';
import * as axeMatchers from 'vitest-axe/matchers';
import { resetMockState } from '@/mocks/node';
import { resetScenarioMemory } from '@/mocks/scenario-selection';
import { resetSessionBridge } from '@/services/http';
import { server } from './msw-server';

expect.extend(axeMatchers);

// MSW em Node com os handlers do app. Requisição sem handler falha o teste.
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

// Cada teste parte do estado conhecido: fixtures + cenário "default".
beforeEach(() => {
  resetMockState('default');
  // O storage volta a ser a fonte (como no navegador após um refresh).
  resetScenarioMemory();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
  resetSessionBridge();
  localStorage.clear();
  sessionStorage.clear();
});

// jsdom não implementa estas APIs; Radix, Embla e hooks de mídia dependem delas.
if (!window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

class ResizeObserverStub implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

class IntersectionObserverStub implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin = '0px';
  readonly thresholds = [0];
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

globalThis.ResizeObserver ??= ResizeObserverStub;
globalThis.IntersectionObserver ??= IntersectionObserverStub;

// Restauração de scroll do router chama scrollTo; jsdom só registra "not implemented".
window.scrollTo = () => {};
Element.prototype.scrollIntoView ??= () => {};
// O axe tenta usar canvas na checagem de contraste; sem canvas ele pula essa etapa.
HTMLCanvasElement.prototype.getContext = () => null;
// Gaveta (vaul) captura o ponteiro ao arrastar; jsdom não implementa.
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;
