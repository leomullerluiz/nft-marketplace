/**
 * Roboto Mono servida localmente (sem Google Fonts), subset latin,
 * `font-display: swap`. Os arquivos 400 e 700 recebem `<link rel="preload">`
 * no build (plugin `preloadFonts` em vite.config.ts), pois o título do hero é
 * candidato a LCP.
 */
import '@fontsource/roboto-mono/latin-300.css';
import '@fontsource/roboto-mono/latin-400.css';
import '@fontsource/roboto-mono/latin-500.css';
import '@fontsource/roboto-mono/latin-700.css';
