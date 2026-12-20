import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';

type Props = {
  message: string;
  /** Called when the toast has been shown long enough. */
  onHide: () => void;
  durationMs?: number;
};

/** A short confirmation that goes away by itself. Render it only while it should show. */
export function Toast({ message, onHide, durationMs = 3000 }: Props) {
  useEffect(() => {
    const timer = setTimeout(onHide, durationMs);
    return () => clearTimeout(timer);
  }, [onHide, durationMs]);

  return (
    <View style={styles.wrapper} pointerEvents="none">
      <Text style={styles.toast} accessibilityRole="alert" accessibilityLiveRegion="polite">
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.md,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  toast: {
    overflow: 'hidden',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.text,
    color: colors.surface,
    fontSize: 16,
    fontWeight: '600',
  },
});
