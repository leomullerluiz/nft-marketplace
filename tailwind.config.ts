import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';
import { fontSizeScale } from './src/styles/typography';

const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  // O container é definido em src/index.css (1200px úteis + padding por breakpoint).
  corePlugins: { container: false },
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Roboto Mono"', 'ui-monospace', 'monospace'],
        mono: ['"Roboto Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: fontSizeScale,
      colors: {
        border: token('border'),
        input: {
          DEFAULT: token('input'),
          strong: token('input-strong'),
        },
        ring: token('ring'),
        background: token('background'),
        foreground: token('foreground'),
        primary: {
          DEFAULT: token('primary'),
          foreground: token('primary-foreground'),
          light: token('primary-light'),
          dark: token('primary-dark'),
        },
        secondary: {
          DEFAULT: token('secondary'),
          foreground: token('secondary-foreground'),
        },
        destructive: {
          DEFAULT: token('destructive'),
          foreground: token('destructive-foreground'),
          text: token('destructive-text'),
          strong: token('destructive-strong'),
        },
        muted: {
          DEFAULT: token('muted'),
          foreground: token('muted-foreground'),
        },
        accent: {
          DEFAULT: token('accent'),
          foreground: token('accent-foreground'),
        },
        popover: {
          DEFAULT: token('popover'),
          foreground: token('popover-foreground'),
        },
        card: {
          DEFAULT: token('card'),
          foreground: token('card-foreground'),
        },
        success: token('success'),
        amber: token('amber'),
        coral: token('coral'),
        'surface-elevated': token('surface-elevated'),
        'text-strong': token('text-strong'),
        'ink-secondary': token('ink-secondary'),
      },
      borderRadius: {
        lg: 'calc(var(--radius) + 4px)',
        md: 'var(--radius)',
        sm: 'calc(var(--radius) - 2px)',
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [animate],
} satisfies Config;
