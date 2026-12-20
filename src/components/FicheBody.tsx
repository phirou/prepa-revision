import { Text } from 'react-native';

import { createStyles, text } from '../theme';

type Props = { html: string };

/**
 * Native (iOS, Android): not rendered yet, the web is the target for now. The web version is
 * FicheBody.web.tsx; Metro picks the right file for each platform.
 *
 * To render fiches on native later:
 *  1. `npx expo install react-native-webview` (then a development build: it has native code).
 *  2. Here, render a WebView with an HTML page built from `html` and the shared stylesheet:
 *     `<style>${ficheCss((name) => palette[name])}</style><div class="fiche">${html}</div>`,
 *     where `palette` is `useTheme().colors` (hex values on native), and the fonts declared
 *     with @font-face or left to the system.
 *  3. Keep the WebView locked down: `originWhitelist={['about:*']}`, `javaScriptEnabled={false}`
 *     (a fiche needs no script), and open links with `Linking.openURL` from
 *     `onShouldStartLoadWithRequest`.
 */
export function FicheBody({ html }: Props) {
  const styles = useStyles();
  void html;
  return (
    <Text style={styles.note}>
      Les fiches s’ouvrent dans la version web de l’application pour l’instant.
    </Text>
  );
}

const useStyles = createStyles(({ colors }) => ({
  note: { ...text.body, color: colors.muted },
}));
