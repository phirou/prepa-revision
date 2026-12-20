import { Text, View } from 'react-native';

import { createStyles, radius, spacing, text } from '../theme';

type Props = {
  /** Omitted for a question de cours before the user has self-graded. */
  verdict?: 'juste' | 'faux';
  /** The expected answer, when it should be spelled out. */
  answer?: string;
  explication: string;
};

export function Feedback({ verdict, answer, explication }: Props) {
  const styles = useStyles();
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

const useStyles = createStyles(({ colors }) => ({
  box: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  juste: { borderColor: colors.success, backgroundColor: colors.successSoft },
  faux: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  verdict: { ...text.heading, fontSize: 24, lineHeight: 30 },
  justeText: { color: colors.success },
  fauxText: { color: colors.danger },
  section: { gap: spacing.xs },
  heading: { ...text.captionStrong, color: colors.muted },
  body: { ...text.body, color: colors.text },
}));
