import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { createStyles, radius, spacing, text } from '../theme';

type Props = {
  title: string;
  body: string;
  /** What to do next (a button), when there is something to do. */
  children?: ReactNode;
};

/** Nothing here yet: says what will appear, and how to make it appear. */
export function EmptyState({ title, body, children }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.box}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.body}>{body}</Text>
      {children}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  // A dashed outline: a place kept for something, like a box left blank in a notebook.
  box: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  title: { ...text.heading, color: colors.text },
  body: { ...text.body, color: colors.muted },
}));
