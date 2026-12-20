import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, ScrollView, Text, View } from 'react-native';

import { useActivity } from '../lib/activityStore';
import { useAuth } from '../lib/auth';
import { useReducedMotion } from '../lib/motion';
import { levelFromXp, totalXp, xpFor } from '../lib/progress';
import type { SessionSummary as Summary } from '../lib/session';
import { createStyles, maxContentWidth, minTouch, radius, spacing, text } from '../theme';
import { Card } from './Card';
import { LevelMeter } from './LevelMeter';
import { PrimaryButton } from './PrimaryButton';

type Props = {
  summary: Summary;
  onExit: () => void;
  /** Opens the account screen. Without it, the "create an account" line is never shown. */
  onCreateAccount?: () => void;
};

/** "+24 XP", arriving with a small pop (or simply there, when motion is reduced). */
function XpEarned({ xp }: { xp: number }) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const [arrival] = useState(() => new Animated.Value(reduced ? 1 : 0));

  useEffect(() => {
    if (reduced) {
      arrival.setValue(1);
      return;
    }
    const pop = Animated.spring(arrival, {
      toValue: 1,
      friction: 5,
      tension: 120,
      useNativeDriver: Platform.OS !== 'web',
    });
    pop.start();
    return () => pop.stop();
  }, [arrival, reduced]);

  return (
    <Animated.View
      style={[
        styles.xp,
        {
          opacity: arrival.interpolate({
            inputRange: [0, 0.4, 1],
            outputRange: [0, 1, 1],
            extrapolate: 'clamp',
          }),
          transform: [
            { scale: arrival.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
          ],
        },
      ]}
    >
      <Text style={styles.xpText}>+{xp} XP</Text>
    </Animated.View>
  );
}

export function SessionSummary({ summary, onExit, onCreateAccount }: Props) {
  const styles = useStyles();
  const auth = useAuth();
  const activity = useActivity();
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  // Only for someone who could create an account and has none: never when accounts are off.
  const showNudge = onCreateAccount && auth.status === 'signedOut' && !nudgeDismissed;

  const earned = xpFor(summary.vues, summary.justes);
  // The answers of this session are already in the log: "before" is the log minus them.
  const xpNow = Math.max(totalXp(activity.log), earned);
  const before = levelFromXp(xpNow - earned);
  const now = levelFromXp(xpNow);
  const leveledUp = now.level > before.level;

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Session terminée
        </Text>

        {summary.vues > 0 ? <XpEarned xp={earned} /> : null}

        {activity.loaded ? (
          <Card>
            {leveledUp ? (
              <Text style={styles.levelUp} accessibilityLiveRegion="polite">
                Niveau {now.level} atteint !
              </Text>
            ) : null}
            {/* After a level-up the bar restarts from empty: it is a new level. */}
            <LevelMeter level={now} animateFrom={leveledUp ? 0 : before.ratio} />
          </Card>
        ) : null}

        <Card>
          <Text style={styles.stat}>Questions vues : {summary.vues}</Text>
          <Text style={[styles.stat, styles.juste]}>Justes : {summary.justes}</Text>
          <Text style={[styles.stat, styles.aRevoir]}>À revoir : {summary.aRevoir}</Text>
        </Card>

        {showNudge ? (
          <View style={styles.nudge}>
            <Pressable accessibilityRole="link" onPress={onCreateAccount} style={styles.nudgeLink}>
              <Text style={styles.nudgeText}>Crée un compte pour garder ta progression</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Masquer"
              onPress={() => setNudgeDismissed(true)}
              hitSlop={8}
              style={styles.nudgeClose}
            >
              <Text style={styles.nudgeCloseText}>×</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.actions}>
        <PrimaryButton label="Revenir à l'accueil" onPress={onExit} />
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  content: { flexGrow: 1, justifyContent: 'center', gap: spacing.md, padding: spacing.md },
  title: { ...text.title, color: colors.text },
  xp: {
    alignSelf: 'flex-start',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderBottomWidth: 4,
    borderBottomColor: colors.goldLedge,
    backgroundColor: colors.gold,
  },
  xpText: { ...text.title, color: colors.onGold },
  levelUp: { ...text.bodyStrong, color: colors.goldText },
  stat: { ...text.body, fontSize: 19, lineHeight: 27, color: colors.text },
  juste: { color: colors.success },
  aRevoir: { color: colors.danger },
  nudge: { flexDirection: 'row', alignItems: 'center' },
  nudgeLink: { flex: 1, minHeight: minTouch, justifyContent: 'center' },
  nudgeText: {
    ...text.body,
    fontSize: 16,
    color: colors.accent,
    textDecorationLine: 'underline',
  },
  nudgeClose: {
    width: minTouch,
    minHeight: minTouch,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudgeCloseText: { ...text.body, fontSize: 24, lineHeight: 28, color: colors.muted },
  actions: { padding: spacing.md },
}));
