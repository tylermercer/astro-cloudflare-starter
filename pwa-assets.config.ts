import {
  defineConfig,
  minimal2023Preset as preset,
} from '@vite-pwa/assets-generator/config';
import { THEME_COLOR } from './src/site.ts';

/**
 * Generates favicon.ico, the web app manifest's icons and the Apple touch icon from
 * public/favicon.svg, next to it in public/. Run `pnpm generate-pwa-assets` after changing the SVG
 * and commit the results. The file names are referenced in src/pages/site.webmanifest.ts and
 * src/layouts/Base.astro.
 */
export default defineConfig({
  headLinkOptions: {
    preset: '2023',
  },
  preset: {
    ...preset,
    // The SVG fills its square, so the icons that browsers show as is keep it edge to edge.
    transparent: {
      ...preset.transparent,
      padding: 0,
    },
    // Android launchers show only the middle two thirds of a maskable icon (72 of its 108dp)
    // before masking it. The favicon's star already sits inside a margin, so this padding puts it
    // well within that visible area; if your favicon's artwork fills its square, pad it more
    // (about 0.45).
    maskable: {
      ...preset.maskable,
      padding: 0.25,
      resizeOptions: {
        ...preset.maskable.resizeOptions,
        background: THEME_COLOR,
      },
    },
    apple: {
      ...preset.apple,
      padding: 0,
      resizeOptions: {
        ...preset.apple.resizeOptions,
        background: THEME_COLOR,
      },
    },
  },
  images: ['public/favicon.svg'],
});
