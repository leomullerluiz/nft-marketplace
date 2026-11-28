import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';
import { fontSizeNames } from '@/styles/typography';

/**
 * Sem isto, o tailwind-merge trata `text-body`, `text-display` etc. como cor
 * e descarta uma das classes em `cn('text-body', 'text-primary')`.
 * A lista vem da mesma escala usada pelo tailwind.config.ts.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [{ text: fontSizeNames }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
