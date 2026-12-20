import { Text, View } from 'react-native';

import type { LevelProgress } from '../lib/progress';
import { createStyles, spacing, text } from '../theme';
import { ProgressBar } from './ProgressBar';

type Props = {
  level: LevelProgress;
  /** Grow the bar from this ratio (0 to 1) to the current one: the end of a session. */
  animateFrom?: number;
};

/** "Niveau 3" and the XP bar to the next level. The figures are always written out. */
export function LevelMeter({ level, animateFrom }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.meter}>
      <View style={styles.row}>
        <Text style={styles.level}>Niveau {level.level}</Text>
        <Text style={styles.xp}>
          {level.xpInLevel} / {level.xpForNext} XP
        </Text>
      </View>
      <ProgressBar
        tone="gold"
        value={level.ratio}
        animateFrom={animateFrom}
        label={`Progression vers le niveau ${level.level + 1}`}
      />
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  meter: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: spacing.md,
  },
  level: { ...text.heading, color: colors.text },
  xp: { ...text.captionStrong, fontSize: 15, color: colors.goldText },
}));
