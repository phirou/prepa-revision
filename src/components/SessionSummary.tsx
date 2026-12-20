import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '../lib/auth';
import type { SessionSummary as Summary } from '../lib/session';
import { colors, radius, spacing } from '../theme';
import { PrimaryButton } from './PrimaryButton';

type Props = {
  summary: Summary;
  onExit: () => void;
  /** Opens the account screen. Without it, the "create an account" line is never shown. */
  onCreateAccount?: () => void;
};

export function SessionSummary({ summary, onExit, onCreateAccount }: Props) {
  const auth = useAuth();
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  // Only for someone who could create an account and has none: never when accounts are off.
  const showNudge = onCreateAccount && auth.status === 'signedOut' && !nudgeDismissed;

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Session terminée
        </Text>
        <View style={styles.card}>
          <Text style={styles.stat}>Questions vues : {summary.vues}</Text>
          <Text style={[styles.stat, styles.juste]}>Justes : {summary.justes}</Text>
          <Text style={[styles.stat, styles.aRevoir]}>À revoir : {summary.aRevoir}</Text>
        </View>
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
      </View>
      <View style={styles.actions}>
        <PrimaryButton label="Revenir à l'accueil" onPress={onExit} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.md },
  title: { fontSize: 28, fontWeight: '700', color: colors.text, textAlign: 'center' },
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  stat: { fontSize: 20, color: colors.text },
  juste: { color: colors.success },
  aRevoir: { color: colors.danger },
  nudge: { flexDirection: 'row', alignItems: 'center' },
  nudgeLink: { flex: 1, minHeight: 44, justifyContent: 'center' },
  nudgeText: { color: colors.primary, fontSize: 16, textDecorationLine: 'underline' },
  nudgeClose: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  nudgeCloseText: { color: colors.muted, fontSize: 24, lineHeight: 28 },
  actions: { padding: spacing.md },
});
