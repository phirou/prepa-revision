// KaTeX's fonts, served by the app itself (public/katex/fonts/, copied by content:build): no
// CDN, nothing sent to a third party. Declared at runtime because their address depends on where
// the site is served (the root in dev, /prepa-revision on GitHub Pages).
import { mathFonts, type MathFont } from './library';
import { sitePath } from './webBase';

/** The @font-face rules for the fonts in `base` (a URL path, no trailing slash). */
export function fontFaceCss(fonts: readonly MathFont[], base: string): string {
  return fonts
    .map(
      (font) =>
        `@font-face{font-display:block;font-family:${font.family};font-style:${font.style};font-weight:${font.weight};src:url(${base}/${font.file}) format("woff2")}`,
    )
    .join('');
}

let loaded = false;

/**
 * Web: declares the KaTeX fonts and downloads them all now (about 300 KB, once). Loaded fonts
 * stay in the page, so a fiche opened later, even with the network gone, still has its maths.
 * Does nothing on native or when called again.
 */
export function loadMathFonts(): void {
  if (loaded || typeof document === 'undefined' || mathFonts.length === 0) return;
  loaded = true;
  const style = document.createElement('style');
  style.id = 'katex-fonts';
  style.textContent = fontFaceCss(mathFonts, sitePath('/katex/fonts'));
  document.head.appendChild(style);
  for (const font of mathFonts) {
    document.fonts?.load(`${font.style} ${font.weight} 16px ${font.family}`).catch(() => undefined);
  }
}
