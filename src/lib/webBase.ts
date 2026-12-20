// Where the web app is really served. The dev server serves it at the root, the GitHub Pages
// build under /prepa-revision, and both bundles carry the same configured base path
// (app.json experiments.baseUrl, inlined as process.env.EXPO_BASE_URL). So the configured value
// alone is wrong in dev: the page's own address decides.

/** Joins the site origin, its base path (app.json experiments.baseUrl) and a route. */
export function buildWebUrl(origin: string, basePath: string, path: string): string {
  return `${origin.replace(/\/+$/, '')}${basePath.replace(/\/+$/, '')}${path}`;
}

/**
 * The base path the page is really served under: the configured one (experiments.baseUrl)
 * only when the current path is inside it. The dev server serves the app at the root, the
 * GitHub Pages build under /prepa-revision, and both builds carry the same configured value.
 */
export function servedBasePath(configured: string, pathname: string): string {
  const base = configured.replace(/\/+$/, '');
  if (base === '') return '';
  return pathname === base || pathname.startsWith(`${base}/`) ? base : '';
}

/** Absolute URL of a route of the app, for the page at `location`. */
export function webAppUrl(
  location: { origin: string; pathname: string },
  configuredBase: string,
  path: string,
): string {
  return buildWebUrl(location.origin, servedBasePath(configuredBase, location.pathname), path);
}

/**
 * Path of a file of the site (something in public/), for the page the user is on:
 * "/content/x.html" in dev, "/prepa-revision/content/x.html" on GitHub Pages.
 */
export function sitePath(path: string, pathname?: string): string {
  const current =
    pathname ?? (typeof window !== 'undefined' && window.location ? window.location.pathname : '/');
  return `${servedBasePath(process.env.EXPO_BASE_URL ?? '', current)}${path}`;
}
