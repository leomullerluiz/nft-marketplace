import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './tabs';

function CatalogTabs() {
  return (
    <Tabs defaultValue="todos">
      <TabsList aria-label="Catálogo">
        <TabsTrigger value="todos">Todos os NFTs</TabsTrigger>
        <TabsTrigger value="novos">Novos lançamentos</TabsTrigger>
        <TabsTrigger value="alta">Em alta</TabsTrigger>
      </TabsList>
      <TabsContent value="todos">Grade com todos os NFTs.</TabsContent>
      <TabsContent value="novos">Lançamentos da semana.</TabsContent>
      <TabsContent value="alta">Os mais procurados.</TabsContent>
    </Tabs>
  );
}

const meta = {
  title: 'UI/Tabs',
  component: CatalogTabs,
} satisfies Meta<typeof CatalogTabs>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Ativa: negrito + sublinhado Primary (estado não depende só de cor). */
export const Default: Story = {};

/** Setas trocam de aba; o conteúdo acompanha. */
export const Keyboard: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    canvas.getByRole('tab', { name: 'Todos os NFTs' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    const novos = canvas.getByRole('tab', { name: 'Novos lançamentos' });
    await expect(novos).toHaveFocus();
    await expect(novos).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('tabpanel')).toHaveTextContent('Lançamentos da semana.');
  },
};

/** 390px: a lista rola na horizontal sem estourar a página. */
export const Mobile: Story = {
  globals: { viewport: { value: 'mobile390' } },
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    await expect(doc.documentElement.scrollWidth).toBeLessThanOrEqual(
      doc.documentElement.clientWidth,
    );
  },
};
