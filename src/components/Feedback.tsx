import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';

type Props = {
  /** Omitted for a question de cours before the user has self-graded. */
  verdict?: 'juste' | 'faux';
  /** The expected answer, when it should be spelled out. */
  answer?: string;
  explication: string;
};

export function Feedback({ verdict, answer, explication }: Props) {
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.box, verdict === 'juste' && styles.juste, verdict === 'faux' && styles.faux]}
    >
      {verdict ? (
        <Text style={[styles.verdict, verdict === 'juste' ? styles.justeText : styles.fauxText]}>
          {verdict === 'juste' ? 'Juste !' : 'Faux'}
        </Text>
      ) : null}
      {answer ? (
        <View style={styles.section}>
          <Text style={styles.heading}>Réponse</Text>
          <Text style={styles.body}>{answer}</Text>
        </View>
      ) : null}
      <View style={styles.section}>
        <Text style={styles.heading}>Explication</Text>
        <Text style={styles.body}>{explication}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  juste: { borderColor: colors.success, backgroundColor: colors.successSoft },
  faux: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  verdict: { fontSize: 22, fontWeight: '700' },
  justeText: { color: colors.success },
  fauxText: { color: colors.danger },
  section: { gap: spacing.xs },
  heading: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  body: { color: colors.text, fontSize: 17, lineHeight: 24 },
});
