import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

/**
 * Sem isto, o tailwind-merge trata `text-body`, `text-display` etc. como cor
 * e descarta uma das classes em `cn('text-body', 'text-primary')`.
 * Manter em sincronia com `fontSizeScale` do tailwind.config.ts.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        {
          text: ['display', 'display-sm', 'heading', 'title', 'body-lg', 'body', 'caption', 'tiny'],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
