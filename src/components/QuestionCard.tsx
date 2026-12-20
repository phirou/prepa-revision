import { Text, View } from 'react-native';

import type { Question } from '../lib/types';
import { createStyles, radius, spacing, text } from '../theme';

type Props = {
  question: Question;
};

export function QuestionCard({ question }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <Text style={styles.kind}>{question.type === 'qcm' ? 'QCM' : 'Question de cours'}</Text>
      <Text style={styles.enonce} accessibilityRole="header">
        {question.enonce}
      </Text>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  // No box around the statement: it is the page itself. The answers are the objects.
  card: { gap: spacing.md, paddingTop: spacing.sm },
  kind: {
    ...text.captionStrong,
    alignSelf: 'flex-start',
    overflow: 'hidden',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radius.pill,
    color: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  enonce: { ...text.question, color: colors.text },
}));
