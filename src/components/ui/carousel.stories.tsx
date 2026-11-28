import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from './carousel';

const slides = [
  'Emerald Ape #042',
  'Sage Nomad #009',
  'Neon Vessel #552',
  'Cosmic Bloom #118',
  'Violet Nomad #314',
];

function CollectionCarousel() {
  return (
    <div className="px-12">
      <Carousel opts={{ align: 'start' }} aria-label="Mais desta coleção">
        <CarouselContent>
          {slides.map((name) => (
            <CarouselItem key={name} className="basis-1/2 md:basis-1/3">
              <div className="flex aspect-square items-end rounded-lg border bg-card p-4">
                <span className="text-body font-bold">{name}</span>
              </div>
            </CarouselItem>
          ))}
        </CarouselContent>
        <CarouselPrevious />
        <CarouselNext />
      </Carousel>
    </div>
  );
}

const meta = {
  title: 'UI/Carousel',
  component: CollectionCarousel,
  parameters: {
    docs: {
      description: {
        component:
          'Base do hero e de "Mais desta coleção". Botões com nome em pt-BR; no início, "Slide anterior" fica desabilitado. Com movimento reduzido, a transição é instantânea.',
      },
    },
  },
} satisfies Meta<typeof CollectionCarousel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Navigation: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const previous = canvas.getByRole('button', { name: 'Slide anterior' });
    const next = canvas.getByRole('button', { name: 'Próximo slide' });
    await waitFor(() => expect(previous).toBeDisabled());
    await userEvent.click(next);
    await waitFor(() => expect(previous).toBeEnabled());
  },
};

export const Mobile: Story = { globals: { viewport: { value: 'mobile390' } } };
