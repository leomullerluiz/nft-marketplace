import type { Loader } from '@storybook/react-vite';
import { setActiveScenario } from '@/mocks/scenario-selection';

/**
 * Aplica `parameters.mockScenario` (ex.: 'slow', ['slow', 'favorites-fail'])
 * antes de qualquer requisição da story. Sem o parâmetro, volta ao 'default'.
 * É um loader (não decorator) para rodar antes do render.
 */
export const mockScenarioLoader: Loader = async (ctx) => ({
  mockScenario: setActiveScenario(ctx.parameters.mockScenario as string | string[] | undefined),
});
