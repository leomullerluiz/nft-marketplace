import type { Meta, StoryObj } from '@storybook/react-vite';
import { BLOG } from '@/content/home';
import { BlogCard } from './blog-card';

const meta = {
  title: 'Marketplace/Home/BlogCard',
  component: BlogCard,
  decorators: [(Story) => <div className="w-72">{Story()}</div>],
  args: { post: BLOG.posts[0]! },
} satisfies Meta<typeof BlogCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Post editorial (fora do escopo): sem link, com selo "Em breve". */
export const Default: Story = {};
