import { Text } from 'react-native';

import { createStyles, radius, spacing, text } from '../theme';

type Props = { kind: 'error' | 'info'; children: string };

/** A message under a form: an error to fix, or a confirmation. Read out by screen readers. */
export function Notice({ kind, children }: Props) {
  const styles = useStyles();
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

const useStyles = createStyles(({ colors }) => ({
  notice: {
    ...text.body,
    fontSize: 16,
    lineHeight: 23,
    padding: spacing.md,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  error: { color: colors.danger, backgroundColor: colors.dangerSoft },
  info: { color: colors.success, backgroundColor: colors.successSoft },
}));
