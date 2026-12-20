import { useState } from 'react';
import { Text, View } from 'react-native';

import { summarize, type QuestionResult } from '../lib/session';
import type { Question } from '../lib/types';
import { createStyles, maxContentWidth, radius, spacing, text } from '../theme';
import { QuestionStep } from './QuestionStep';
import { SessionSummary } from './SessionSummary';

type Props = {
  questions: Question[];
  onExit: () => void;
  /** Called once per question, when the user answers (QCM) or self-grades (cours). */
  onAnswer?: (question: Question, result: QuestionResult) => void;
  /** Opens the account screen, from the light invitation on the summary. */
  onCreateAccount?: () => void;
};

/** A session = the given questions in order, results kept in memory, then a summary. */
export function RevisionSession({ questions, onExit, onAnswer, onCreateAccount }: Props) {
  const styles = useStyles();
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<Record<string, QuestionResult>>({});

  if (index >= questions.length) {
    return (
      <SessionSummary
        summary={summarize(results)}
        onExit={onExit}
        onCreateAccount={onCreateAccount}
      />
    );
  }

  const question = questions[index];
  const progress = (index + 1) / questions.length;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.counter}>
          Question {index + 1} / {questions.length}
        </Text>
        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: questions.length, now: index + 1 }}
        >
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
      </View>
      <QuestionStep
        key={question.id}
        question={question}
        isLast={index === questions.length - 1}
        onResult={(result) => {
          setResults((prev) => ({ ...prev, [question.id]: result }));
          onAnswer?.(question, result);
        }}
        onNext={() => setIndex((i) => i + 1)}
      />
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1 },
  header: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  counter: { ...text.captionStrong, fontSize: 15, color: colors.muted },
  track: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent },
}));
