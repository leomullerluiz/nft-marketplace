/**
 * Prova dos decorators globais (SPEC-03): QueryClient, router em memória,
 * cenário de mock e MSW. Não é componente do app: por isso fala com React
 * Query e Axios direto, o que a UI real faz via facades (SPEC-05).
 */
import { useQuery } from '@tanstack/react-query';
import { Link, useRouterState } from '@tanstack/react-router';
import type { Meta, StoryObj } from '@storybook/react-vite';
import axios from 'axios';
import { expect, userEvent, within } from 'storybook/test';
import { Skeleton } from '@/components/ui/skeleton';
import { HealthResponseSchema } from '@/contracts';

function DecoratorsDemo() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) =>
      axios.get('/api/health', { signal }).then((r) => HealthResponseSchema.parse(r.data)),
  });
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="flex max-w-md flex-col gap-3 rounded-lg border bg-card p-6">
      <h2 className="text-title">Decorators</h2>
      {health.isPending ? (
        <Skeleton className="h-5 w-48" />
      ) : health.isError ? (
        <p className="text-destructive-text">Falha: {health.error.message}</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-body">
          <dt className="text-muted-foreground">Status da API</dt>
          <dd>{health.data.status}</dd>
          <dt className="text-muted-foreground">Cenário</dt>
          <dd>{health.data.scenario.join(', ')}</dd>
        </dl>
      )}
      <p className="text-body">
        <span className="text-muted-foreground">Rota atual: </span>
        <span data-testid="pathname">{pathname}</span>
      </p>
      <Link to="/" className="text-body text-accent-foreground underline-offset-4 hover:underline">
        Ir para o início
      </Link>
    </div>
  );
}

const meta = {
  title: 'Infra/Decorators',
  component: DecoratorsDemo,
  tags: ['!autodocs'],
} satisfies Meta<typeof DecoratorsDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Requisição mockada pelo MSW, router em memória e navegação por Link. */
export const RequisicaoMockada: Story = {
  parameters: { route: '/nft/emerald-ape-042', mockScenario: 'favorites-fail' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('ok')).toBeInTheDocument();
    await expect(canvas.getByText('favorites-fail')).toBeInTheDocument();
    await expect(canvas.getByTestId('pathname')).toHaveTextContent('/nft/emerald-ape-042');

    await userEvent.click(canvas.getByRole('link', { name: 'Ir para o início' }));
    await expect(canvas.getByTestId('pathname')).toHaveTextContent(/^\/$/);
  },
};

/** Sem `mockScenario`, a story volta ao cenário padrão. */
export const CenarioPadrao: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('default')).toBeInTheDocument();
  },
};

/** `appRoutes: true` usa a árvore real de rotas do app (base das stories de `Pages/`). */
export const RotasDoApp: Story = {
  parameters: { appRoutes: true, route: '/' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('heading', { level: 1, name: 'Seja dono do futuro da arte digital' }),
    ).toBeInTheDocument();
  },
};
