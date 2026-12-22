import { useEffect, useInsertionEffect } from 'react';
import { Text } from 'react-native';

import { loadMathFonts, loadMathStyles } from '../lib/mathFonts';
import type { MathTextProps } from './MathText';

/**
 * Web: a line of a question, with its formulas. The HTML was made at build time by
 * `npm run content:build` (Markdown with raw HTML disabled, LaTeX by KaTeX): nothing is parsed
 * here. It sits inside the app's own text, so it takes its font, size and theme color.
 */
export function MathText({ text, html, prefix, ...rest }: MathTextProps) {
  // Before the first paint: KaTeX's layout rules (usually already there, see app/_layout.tsx).
  useInsertionEffect(() => {
    if (html) loadMathStyles();
  }, [html]);
  useEffect(() => {
    if (html) loadMathFonts();
  }, [html]);

  if (!html) {
    return (
      <Text {...rest}>
        {prefix}
        {text}
      </Text>
    );
  }
  return (
    <Text {...rest}>
      {prefix}
      <span className="math-text" dangerouslySetInnerHTML={{ __html: html }} />
    </Text>
  );
}
