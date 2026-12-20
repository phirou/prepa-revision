import { useEffect } from 'react';

import { katexCss } from '../lib/library';
import { loadMathFonts } from '../lib/mathFonts';
import { colorVariable } from '../theme/tokens';
import { ficheCss } from './ficheCss';

// KaTeX's layout first, then the fiche's look. On web the palette is CSS variables: light and
// dark switch with no re-render, maths included (KaTeX draws with the current text color).
const CSS = katexCss + ficheCss((name) => `var(${colorVariable(name)})`);

type Props = { html: string };

/**
 * Web: the fiche's HTML, rendered at build time by `npm run content:build` (Markdown with raw
 * HTML disabled, LaTeX by KaTeX). It is bundled with the app, and KaTeX's fonts are served by
 * the app itself, so a fiche reads offline once the app is loaded.
 */
export function FicheBody({ html }: Props) {
  // Usually already done at app start (app/_layout.tsx); here in case it was not.
  useEffect(loadMathFonts, []);
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="fiche" lang="fr" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
