import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const token = (name: string) => `hsl(var(--${name}) / <alpha-value>)`;

/**
 * Escala tipográfica do Figma (SPEC-02), em rem para respeitar o zoom de texto.
 * Os nomes também estão registrados no tailwind-merge (src/lib/utils.ts).
 */
export const fontSizeScale = {
  display: ['2.6875rem', { lineHeight: '4.375rem', fontWeight: '700' }], // 43/70
  'display-sm': ['2rem', { lineHeight: '2.5rem', fontWeight: '700' }], // 32/40
  heading: ['1.75rem', { lineHeight: '2rem', fontWeight: '700' }], // 28/32
  title: ['1.375rem', { lineHeight: '1.75rem', fontWeight: '500' }], // 22/28
  'body-lg': ['1.125rem', { lineHeight: '1.5rem', fontWeight: '500' }], // 18/24
  body: ['0.9375rem', { lineHeight: '1.375rem', fontWeight: '400' }], // 15/22
  caption: ['0.8125rem', { lineHeight: '1.125rem', fontWeight: '400' }], // 13/18
  tiny: ['0.6875rem', { lineHeight: '1rem', fontWeight: '500' }], // 11/16
} satisfies NonNullable<Config['theme']>['fontSize'];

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
