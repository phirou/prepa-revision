// The look of a fiche: the app's typography and colors, as CSS for the pre-rendered HTML.
// Shared by the web renderer (FicheBody.web.tsx) and, later, a native WebView renderer.
import { fontNames, type Palette } from '../theme/tokens';

const FALLBACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

/**
 * CSS for `.fiche`. `color(name)` gives a palette color: a CSS variable on web (the theme
 * switches by itself), a hex value in a native WebView (rebuild the page when the theme changes).
 */
export function ficheCss(color: (name: keyof Palette) => string): string {
  return `
/* Never wider than the column: only a long display formula scrolls, inside its own box. */
.fiche { box-sizing: border-box; width: 100%; min-width: 0; max-width: 100%; color: ${color('text')}; font-family: ${fontNames.body}, ${FALLBACK}; font-size: 17px; line-height: 1.6; overflow-wrap: break-word; }
.fiche p, .fiche li, .fiche h1, .fiche h2, .fiche h3, .fiche h4, .fiche blockquote { max-width: 100%; }
.fiche > :first-child { margin-top: 0; }
.fiche > :last-child { margin-bottom: 0; }
.fiche p, .fiche ul, .fiche ol, .fiche blockquote, .fiche table { margin: 0 0 14px; }
.fiche h1, .fiche h2, .fiche h3, .fiche h4 { font-family: ${fontNames.display}, ${FALLBACK}; font-weight: normal; color: ${color('text')}; margin: 26px 0 8px; }
.fiche h1 { font-size: 24px; line-height: 30px; }
.fiche h2 { font-size: 21px; line-height: 27px; }
.fiche h3, .fiche h4 { font-size: 18px; line-height: 24px; }
.fiche strong, .fiche b { font-family: ${fontNames.bodyBold}, ${FALLBACK}; font-weight: normal; }
.fiche a { color: ${color('accent')}; text-underline-offset: 3px; }
.fiche ul, .fiche ol { padding-left: 1.4em; }
.fiche li { margin: 4px 0; }
.fiche li::marker { color: ${color('accent')}; }
.fiche blockquote { padding: 2px 0 2px 14px; border-left: 4px solid ${color('accent')}; color: ${color('muted')}; }
.fiche code { font-size: 0.92em; padding: 1px 5px; border-radius: 6px; background: ${color('track')}; }
.fiche pre { overflow-x: auto; padding: 12px; border-radius: 8px; background: ${color('track')}; }
.fiche pre code { padding: 0; background: none; }
.fiche hr { border: 0; border-top: 1px solid ${color('border')}; margin: 22px 0; }
.fiche table { border-collapse: collapse; display: block; overflow-x: auto; }
.fiche th, .fiche td { padding: 6px 10px; border: 1px solid ${color('border')}; text-align: left; }
/* KaTeX: its colors follow the text (currentColor), so the theme applies to the maths too. */
.fiche .katex { font-size: 1.1em; color: inherit; }
.fiche .katex-display { display: block; max-width: 100%; overflow-x: auto; overflow-y: hidden; margin: 14px 0; padding: 6px 0; text-align: center; -webkit-overflow-scrolling: touch; }
.fiche .katex-display > .katex { font-size: 1.15em; }
`;
}
