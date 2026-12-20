import { StyleSheet, Text } from 'react-native';

import { colors, radius, spacing } from '../theme';

type Props = { kind: 'error' | 'info'; children: string };

/** A message under a form: an error to fix, or a confirmation. Read out by screen readers. */
export function Notice({ kind, children }: Props) {
  return (
    <Text
      accessibilityRole={kind === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, kind === 'error' ? styles.error : styles.info]}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  notice: {
    padding: spacing.md,
    borderRadius: radius.md,
    fontSize: 16,
    lineHeight: 22,
  },
  error: { color: colors.danger, backgroundColor: colors.dangerSoft },
  info: { color: colors.success, backgroundColor: colors.successSoft },
});
