import { renderToStaticMarkup } from 'react-dom/server';
// Internal path: expo-router only exports the hook publicly, not the provider it reads from.
import { ServerDocument } from 'expo-router/build/server/ServerDocument';

import Root from '../app/+html';

// Regression: the web export injects the JS bundles and styles through these nodes.
// If app/+html.tsx drops them, the page never hydrates and no button works on web.
test('the web HTML shell renders the injected head and body nodes', () => {
  const html = renderToStaticMarkup(
    <ServerDocument
      data={{
        headNodes: <style id="test-head-node" />,
        bodyNodes: <script id="test-body-node" src="/bundle.js" defer />,
      }}
    >
      <Root>
        <div id="root" />
      </Root>
    </ServerDocument>,
  );

  expect(html).toMatch(/<head>.*id="test-head-node".*<\/head>/);
  expect(html).toMatch(/<body>.*id="test-body-node".*<\/body>/);
});
