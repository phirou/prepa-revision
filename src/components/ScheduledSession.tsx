import { useState } from 'react';
import { Text, View } from 'react-native';

import { recordReview, useReviews } from '../lib/reviewStore';
import { buildSession, type ReviewStates } from '../lib/scheduler';
import type { Question } from '../lib/types';
import { createStyles, maxContentWidth, spacing, text } from '../theme';
import { PrimaryButton } from './PrimaryButton';
import { RevisionSession } from './RevisionSession';

type Props = {
  /** All the questions available; the scheduler picks from them. */
  bank: Question[];
  onExit: () => void;
  /** Maximum number of questions. Defaults to the scheduler's session size. */
  size?: number;
  /** Opens the account screen, from the light invitation on the summary. */
  onCreateAccount?: () => void;
};

/**
 * A session driven by spaced repetition: waits for the saved review states, serves the due
 * questions first then new ones, and saves each answer.
 */
export function ScheduledSession(props: Props) {
  const { states, loaded } = useReviews();
  // Reading storage is near-instant; render nothing rather than flash a loader.
  if (!loaded) return null;
  return <LoadedSession {...props} states={states} />;
}

function LoadedSession({
  bank,
  onExit,
  size,
  onCreateAccount,
  states,
}: Props & { states: ReviewStates }) {
  const styles = useStyles();
  // Built once per visit: answering must not reshuffle the session in progress.
  const [questions] = useState(() => buildSession(bank, states, new Date(), size));

  if (questions.length === 0) {
    return (
      <View style={styles.container}>
        <View style={styles.content}>
          <Text style={styles.title} accessibilityRole="header">
            Tu es à jour
          </Text>
          <Text style={styles.body}>
            Aucune question à revoir pour l’instant. Reviens plus tard pour tes prochaines
            révisions.
          </Text>
        </View>
        <View style={styles.actions}>
          <PrimaryButton label="Revenir à l'accueil" onPress={onExit} />
        </View>
      </View>
    );
  }

  return (
    <RevisionSession
      questions={questions}
      onExit={onExit}
      onCreateAccount={onCreateAccount}
      onAnswer={(question, result) => void recordReview(question.id, result, new Date())}
    />
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  content: { flex: 1, justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  title: { ...text.title, color: colors.text },
  body: { ...text.body, color: colors.muted },
  actions: { padding: spacing.md },
}));
