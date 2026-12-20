import { Text, View } from 'react-native';

import { createStyles, radius, spacing, text } from '../theme';

type Props = { url: string; title: string; width: number; height: number };

/**
 * Native (iOS, Android): not shown yet, the web is the target for now. The web version, a
 * sandboxed iframe, is AnimationFrame.web.tsx.
 *
 * To show animations on native later: `npx expo install react-native-webview`, load the page
 * with `source={{ uri: <the full https URL of the deployed page> }}`, and keep it as closed as
 * the iframe: `originWhitelist` limited to that site and the two CDNs, no access to files, and
 * every navigation away from the page refused in `onShouldStartLoadWithRequest`.
 */
export function AnimationFrame({ width, height }: Props) {
  const styles = useStyles();
  return (
    <View style={[styles.box, { width, height }]}>
      <Text style={styles.note}>
        Les animations s’ouvrent dans la version web de l’application pour l’instant.
      </Text>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  box: {
    justifyContent: 'center',
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  note: { ...text.body, color: colors.muted },
}));
