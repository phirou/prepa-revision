import { Text, View } from 'react-native';

import { createStyles, radius, text } from '../theme';

type Props = {
  /** A few characters stamped in the middle ("3 j", "100"). */
  mark: string;
  unlocked: boolean;
  size?: number;
};

/**
 * A badge, drawn as the ink stamp a teacher leaves on a notebook: two rings, slightly askew.
 * Locked, it is only the dashed outline of where the stamp will go.
 */
export function Stamp({ mark, unlocked, size = 72 }: Props) {
  const styles = useStyles();
  return (
    <View
      style={[
        styles.outer,
        { width: size, height: size },
        unlocked ? styles.outerUnlocked : styles.outerLocked,
      ]}
    >
      <View style={[styles.inner, unlocked ? styles.innerUnlocked : styles.innerLocked]}>
        <Text
          style={[styles.mark, unlocked ? styles.markUnlocked : styles.markLocked]}
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
        >
          {mark}
        </Text>
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  outer: {
    padding: 4,
    borderRadius: radius.pill,
    borderWidth: 2,
    transform: [{ rotate: '-8deg' }],
  },
  outerUnlocked: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  outerLocked: { borderColor: colors.borderStrong, borderStyle: 'dashed' },
  inner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  innerUnlocked: { borderColor: colors.accent },
  innerLocked: { borderColor: 'transparent' },
  mark: { ...text.label, fontSize: 20, lineHeight: 24 },
  markUnlocked: { color: colors.accent },
  markLocked: { color: colors.muted },
}));
