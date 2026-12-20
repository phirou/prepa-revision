import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { createStyles, radius, spacing, text, useTheme } from '../theme';
import { PrimaryButton } from './PrimaryButton';

/**
 * The only permission an animation gets: to run its own scripts. Never add allow-same-origin
 * (it could then read the app's storage), allow-top-navigation, allow-forms or allow-popups.
 */
export const SANDBOX = 'allow-scripts';

/** Past this, a page that has not arrived counts as failed. */
const TIMEOUT_MS = 15000;

type Props = {
  /** The page, served by the web build (content:build copies it to public/). */
  url: string;
  title: string;
  width: number;
  height: number;
};

type Status = 'loading' | 'ready' | 'failed';

const CDN = /cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net/;

/**
 * Web: an animation is untrusted HTML. It is fetched, then shown in a sandboxed frame with no
 * origin of its own: it cannot reach the app, its storage, the page around it or the network
 * beyond the two allowed CDNs (the page also carries a Content-Security-Policy, see
 * scripts/content/lib.js).
 */
export function AnimationFrame(props: Props) {
  // Each attempt is a fresh loader: "Réessayer" starts again from "loading".
  const [attempt, setAttempt] = useState(0);
  return (
    <FrameLoader
      key={`${props.url}#${attempt}`}
      {...props}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}

function isOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function FrameLoader({ url, title, width, height, onRetry }: Props & { onRetry: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [page, setPage] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let cancelled = false;

    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        if (cancelled) return;
        // Its scripts come from a CDN that cannot be reached: it would only show a blank frame.
        if (isOffline() && CDN.test(html)) {
          setOffline(true);
          setStatus('failed');
          return;
        }
        setPage(html);
      })
      .catch(() => {
        if (cancelled) return;
        setOffline(isOffline());
        setStatus('failed');
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [url]);

  // The frame fires "load" once the page and its scripts are in (sandboxed or not, the event
  // reaches this element). If a CDN script hangs, show the frame anyway rather than spin forever.
  useEffect(() => {
    if (page === null) return;
    const timer = setTimeout(
      () => setStatus((current) => (current === 'loading' ? 'ready' : current)),
      TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [page]);

  if (status === 'failed') {
    return (
      <View style={[styles.box, styles.fallback, { width, height }]} accessibilityRole="alert">
        <Text style={styles.fallbackTitle}>L’animation n’a pas pu se charger</Text>
        <Text style={styles.fallbackBody}>
          {offline
            ? 'Tu es hors ligne. Reconnecte-toi, puis réessaie.'
            : 'Vérifie ta connexion, puis réessaie.'}
        </Text>
        <PrimaryButton label="Réessayer" variant="secondary" onPress={onRetry} />
      </View>
    );
  }

  return (
    <View style={[styles.box, { width, height }]}>
      {page !== null ? (
        <iframe
          title={title}
          srcDoc={page}
          sandbox={SANDBOX}
          referrerPolicy="no-referrer"
          onLoad={() => setStatus('ready')}
          style={{ border: 0, width: '100%', height: '100%', display: 'block' }}
        />
      ) : null}
      {status === 'loading' ? (
        <View style={styles.loading} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingLabel}>Chargement de l’animation…</Text>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  box: {
    overflow: 'hidden',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  loading: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  loadingLabel: { ...text.body, color: colors.muted },
  fallback: { justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  fallbackTitle: { ...text.heading, color: colors.text },
  fallbackBody: { ...text.body, color: colors.muted },
}));
