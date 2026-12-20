import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

import { palettes, themeBootScript, themeCss } from '../src/theme/tokens';

// Site base path (app.json experiments.baseUrl), inlined at build time. '' when served at the root.
const BASE = process.env.EXPO_BASE_URL ?? '';

// Web only: the HTML shell used by the static web export. Runs in Node, not in the browser.
// `headNodes` / `bodyNodes` carry the JS bundles and React Native Web styles: without them the
// exported page never hydrates and nothing is tappable. Keep them when editing this file.
export default function Root({ children }: PropsWithChildren) {
  const { htmlAttributes, bodyAttributes, headNodes, bodyNodes } = useServerDocumentContext();
  return (
    <html lang="fr" {...htmlAttributes}>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        {/* The browser bar takes the color of the page, in each theme. */}
        <meta
          name="theme-color"
          data-scheme="light"
          media="(prefers-color-scheme: light)"
          content={palettes.light.background}
        />
        <meta
          name="theme-color"
          data-scheme="dark"
          media="(prefers-color-scheme: dark)"
          content={palettes.dark.background}
        />
        {/* Both palettes as CSS variables, then the saved "Clair / Sombre" choice, before the
            first paint: the pre-rendered page is in the right theme at once. */}
        <style id="theme" dangerouslySetInnerHTML={{ __html: themeCss() }} />
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
        <link rel="manifest" href={`${BASE}/manifest.json`} />
        <link rel="apple-touch-icon" href={`${BASE}/icon-192.png`} />
        <ScrollViewStyleReset />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}
