import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Skeleton, SkeletonGroup } from './skeleton';

/** Esqueleto com as dimensões do NftCard (258 × ~356), para não haver CLS. */
function NftCardSkeleton() {
  return (
    <div className="flex w-[258px] flex-col gap-3 rounded-lg border bg-card p-3">
      <Skeleton className="aspect-square w-full" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-4 w-1/3" />
    </div>
  );
}

function CatalogLoading({ count = 3 }: { count?: number }) {
  return (
    <SkeletonGroup label="Carregando catálogo" className="flex flex-wrap gap-8">
      {Array.from({ length: count }, (_, i) => (
        <NftCardSkeleton key={i} />
      ))}
    </SkeletonGroup>
  );
}

const meta = {
  title: 'UI/Skeleton',
  component: CatalogLoading,
  parameters: {
    docs: {
      description: {
        component:
          'Shimmer via classe `.skeleton`. Com `prefers-reduced-motion: reduce`, o brilho é desligado e fica só o bloco. `Skeleton` é decorativo; `SkeletonGroup` anuncia "Carregando…" e marca `aria-busy`.',
      },
    },
  },
} satisfies Meta<typeof CatalogLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const CardGrid: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByText('Carregando catálogo').parentElement!;
    await expect(group).toHaveAttribute('aria-busy', 'true');
  },
};

export const TextLines: Story = {
  render: () => (
    <SkeletonGroup className="flex max-w-md flex-col gap-2">
      <Skeleton className="h-7 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-5/6" />
      <Skeleton className="h-4 w-1/2" />
    </SkeletonGroup>
  ),
};
