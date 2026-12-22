import { Text, View } from 'react-native';

import type { Question } from '../lib/types';
import { createStyles, radius, spacing, text } from '../theme';
import { DraftBadge } from './LibraryCard';
import { MathText } from './MathText';

type Props = {
  question: Question;
};

export function QuestionCard({ question }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.kind}>{question.type === 'qcm' ? 'QCM' : 'Question de cours'}</Text>
        {/* A question not checked yet: only ever served in development. */}
        {question.verified === false ? <DraftBadge /> : null}
      </View>
      <MathText
        text={question.enonce}
        html={question.enonceHtml}
        style={styles.enonce}
        accessibilityRole="header"
      />
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  // No box around the statement: it is the page itself. The answers are the objects.
  card: { gap: spacing.md, paddingTop: spacing.sm },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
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
