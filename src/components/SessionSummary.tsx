import { StyleSheet, Text, View } from 'react-native';

import type { SessionSummary as Summary } from '../lib/session';
import { colors, radius, spacing } from '../theme';
import { PrimaryButton } from './PrimaryButton';

type Props = {
  summary: Summary;
  onExit: () => void;
};

export function SessionSummary({ summary, onExit }: Props) {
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
  actions: { padding: spacing.md },
});
