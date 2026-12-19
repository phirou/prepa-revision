import { StyleSheet, Text, View } from 'react-native';

import type { Question } from '../lib/types';
import { colors, radius, spacing } from '../theme';

type Props = {
  question: Question;
};

export function QuestionCard({ question }: Props) {
  return (
    <View style={styles.card}>
      <Text style={styles.kind}>{question.type === 'qcm' ? 'QCM' : 'Question de cours'}</Text>
      <Text style={styles.enonce} accessibilityRole="header">
        {question.enonce}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  kind: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  enonce: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 30,
  },
});
