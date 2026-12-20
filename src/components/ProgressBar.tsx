import { useEffect, useState } from 'react';
import { Animated, View } from 'react-native';

import { useReducedMotion } from '../lib/motion';
import { createStyles, radius } from '../theme';

type Props = {
  /** How full, from 0 to 1. */
  value: number;
  /** What the bar measures, for screen readers. */
  label: string;
  /** "gold" is the XP bar: thicker, highlighter yellow. */
  tone?: 'accent' | 'gold' | 'success';
  /** Start from this value and grow to `value` (skipped when motion is reduced). */
  animateFrom?: number;
};

const clamp = (value: number) => Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));

/** A horizontal bar. The exact figure is always written next to it by the caller. */
export function ProgressBar({ value, label, tone = 'accent', animateFrom }: Props) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const target = clamp(value);
  const animate = animateFrom !== undefined && !reduced;
  const [width] = useState(() => new Animated.Value(animate ? clamp(animateFrom) : target));

  useEffect(() => {
    if (!animate) {
      width.setValue(target);
      return;
    }
    // Width cannot use the native driver; the bar is tiny, the JS driver is fine.
    const grow = Animated.timing(width, {
      toValue: target,
      duration: 700,
      delay: 250,
      useNativeDriver: false,
    });
    grow.start();
    return () => grow.stop();
  }, [animate, target, width]);

  return (
    <View
      style={[styles.track, tone === 'gold' && styles.goldTrack]}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(target * 100) }}
    >
      <Animated.View
        style={[
          styles.fill,
          styles[tone],
          {
            width: width.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
          },
        ]}
      />
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
    overflow: 'hidden',
  },
  // The XP bar is a highlighter stroke: thick, with squarer ends.
  goldTrack: { height: 16, borderRadius: radius.sm, backgroundColor: colors.goldTrack },
  fill: { height: '100%', borderRadius: radius.pill },
  accent: { backgroundColor: colors.accent },
  success: { backgroundColor: colors.success },
  gold: {
    backgroundColor: colors.gold,
    borderRadius: radius.sm,
    borderBottomWidth: 3,
    borderBottomColor: colors.goldLedge,
  },
}));
