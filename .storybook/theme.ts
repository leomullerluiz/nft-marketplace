import { create } from 'storybook/theming';
import { colorTokens } from '../src/styles/tokens';

/** Interface do Storybook (manager e docs) com a identidade Kurio. */
export const kurioTheme = create({
  base: 'dark',
  brandTitle: 'Kurio — Design System',
  brandTarget: '_self',

  fontBase: '"Roboto Mono", ui-monospace, monospace',
  fontCode: '"Roboto Mono", ui-monospace, monospace',

  colorPrimary: colorTokens.primary.hex,
  colorSecondary: colorTokens.primary.hex,

  appBg: colorTokens.card.hex,
  appContentBg: colorTokens.background.hex,
  appPreviewBg: colorTokens.background.hex,
  appBorderColor: colorTokens.border.hex,
  appBorderRadius: 6,

  textColor: colorTokens.foreground.hex,
  textInverseColor: colorTokens.background.hex,
  textMutedColor: colorTokens['muted-foreground'].hex,

  barBg: colorTokens.card.hex,
  barTextColor: colorTokens['muted-foreground'].hex,
  barSelectedColor: colorTokens['accent-foreground'].hex,
  barHoverColor: colorTokens['accent-foreground'].hex,

  inputBg: colorTokens.card.hex,
  inputBorder: colorTokens['input-strong'].hex,
  inputTextColor: colorTokens.foreground.hex,
  inputBorderRadius: 6,
});
