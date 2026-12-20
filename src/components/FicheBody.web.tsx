import { colorVariable } from '../theme/tokens';
import { ficheCss } from './ficheCss';

// On web the palette is CSS variables: light and dark switch with no re-render.
const CSS = ficheCss((name) => `var(${colorVariable(name)})`);

type Props = { html: string };

/**
 * Web: the fiche's HTML, rendered at build time by `npm run content:build` (Markdown with raw
 * HTML disabled, LaTeX as MathML). It is bundled with the app, so it reads offline too.
 */
export function FicheBody({ html }: Props) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="fiche" lang="fr" dangerouslySetInnerHTML={{ __html: html }} />
    </>
  );
}
