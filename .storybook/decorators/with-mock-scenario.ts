import type { Loader } from '@storybook/react-vite';
import { activateScenario } from '@/mocks/scenarios/runtime';

/**
 * Ativa `parameters.mockScenario` (ex.: 'slow', ['slow', 'favorites-fail'])
 * antes de qualquer requisição da story. Sem o parâmetro, volta ao 'default'.
 * Ativar (e não só gravar a escolha) zera contadores e aplica ganchos, para
 * uma story não herdar o cenário da anterior.
 */
export const mockScenarioLoader: Loader = async (ctx) => ({
  mockScenario: activateScenario(
    (ctx.parameters.mockScenario as string | string[] | undefined) ?? 'default',
  ).names,
});
