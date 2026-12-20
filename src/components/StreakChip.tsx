import { Text, View } from 'react-native';

import type { Streaks } from '../lib/progress';
import { createStyles, minTouch, radius, spacing, text, useTheme } from '../theme';
import { Icon } from './Icon';

/** "3 jours d'affilée", in words. A streak of zero is said plainly, with no reproach. */
export function streakLabel(days: number): string {
  if (days <= 0) return 'Pas de série en cours';
  return days === 1 ? '1 jour d’affilée' : `${days} jours d’affilée`;
}

type Props = { streaks: Streaks };

/** The current streak. The flame is lit once there is an answer today. */
export function StreakChip({ streaks }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const running = streaks.current > 0;
  return (
    <View style={[styles.chip, running && styles.running]}>
      <Icon
        name="flame"
        size={20}
        color={running && streaks.activeToday ? colors.flame : colors.muted}
      />
      <Text style={[styles.label, running && styles.runningLabel]}>
        {streakLabel(streaks.current)}
      </Text>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs + 2,
    minHeight: minTouch - 8,
    paddingVertical: spacing.xs,
    paddingLeft: spacing.sm + 2,
    paddingRight: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
  },
  running: { backgroundColor: colors.flameSoft },
  label: { ...text.captionStrong, fontSize: 15, color: colors.muted },
  runningLabel: { color: colors.flameText },
}));
