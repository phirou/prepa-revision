import { useEffect, useState } from 'react';
import { Animated, Platform, View } from 'react-native';

import { useReducedMotion } from '../lib/motion';
import { createStyles, radius, spacing, text } from '../theme';

type Props = {
  message: string;
  /** Called when the toast has been shown long enough. */
  onHide: () => void;
  durationMs?: number;
};

/** A short confirmation that goes away by itself. Render it only while it should show. */
export function Toast({ message, onHide, durationMs = 3000 }: Props) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    const timer = setTimeout(onHide, durationMs);
    return () => clearTimeout(timer);
  }, [onHide, durationMs]);

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return;
    }
    const fade = Animated.timing(opacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: Platform.OS !== 'web',
    });
    fade.start();
    return () => fade.stop();
  }, [opacity, reduced]);

  return (
    <View style={styles.wrapper} pointerEvents="none">
      <Animated.Text
        style={[styles.toast, { opacity }]}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
      >
        {message}
      </Animated.Text>
    </View>
  );
}

const useStyles = createStyles(({ colors, shadows }) => ({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.md,
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  toast: {
    ...text.bodyStrong,
    fontSize: 16,
    overflow: 'hidden',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.toast,
    color: colors.onToast,
    boxShadow: shadows.floating,
  },
}));
