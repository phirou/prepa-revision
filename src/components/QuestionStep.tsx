import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';

import { verifiedItems } from '../lib/library';
import { useReducedMotion } from '../lib/motion';
import type { QuestionResult } from '../lib/session';
import { shuffled } from '../lib/shuffle';
import type { Question } from '../lib/types';
import { createStyles, maxContentWidth, spacing, text } from '../theme';
import { ChoiceButton, type ChoiceState } from './ChoiceButton';
import { Feedback } from './Feedback';
import { PrimaryButton } from './PrimaryButton';
import { QuestionCard } from './QuestionCard';
import { ReportSheet } from './ReportSheet';
import { TextLink } from './TextLink';
import { Toast } from './Toast';

type Props = {
  question: Question;
  isLast: boolean;
  onResult: (result: QuestionResult) => void;
  onNext: () => void;
};

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * One question: content scrolls, actions stay anchored at the bottom (one-thumb use).
 * Render it with `key={question.id}` so its local state resets for each question.
 */
export function QuestionStep({ question, isLast, onResult, onNext }: Props) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [graded, setGraded] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [thanked, setThanked] = useState(false);
  const hideThanks = useCallback(() => setThanked(false), []);
  const scrollRef = useRef<ScrollViewInstance>(null);
  // The answers are drawn in a new order each time the question comes up (this component is
  // mounted once per question): where the right answer sits must not be something to learn.
  // The order then stays put until the next question.
  const [choices] = useState(() => shuffled(question.choices));

  const isQcm = question.type === 'qcm';
  const answered = isQcm ? selected !== null : graded;
  /** The correction (answer + explanation) is on screen: the moment an error can be spotted. */
  const corrected = isQcm ? selected !== null : revealed;
  const correctChoices = choices.filter((c) => c.correct);
  const answerText = correctChoices.map((c) => c.texte).join(' · ');
  // Rendered at build time when an answer has formulas; plain answers are escaped by hand here.
  const answerHtml = correctChoices.some((c) => c.html)
    ? correctChoices.map((c) => c.html ?? escapeHtml(c.texte)).join(' · ')
    : undefined;
  /** A verified fiche of the question's chapter, to go over the lesson after the correction. */
  const fiche = verifiedItems(question.chapter_id, 'fiche')[0];

  function choiceState(index: number): ChoiceState {
    if (selected === null) return 'idle';
    if (choices[index].correct) return 'correct';
    return index === selected ? 'wrong' : 'locked';
  }

  function selectChoice(index: number) {
    if (selected !== null) return;
    setSelected(index);
    onResult(choices[index].correct ? 'juste' : 'a_revoir');
  }

  function grade(result: QuestionResult) {
    setGraded(true);
    onResult(result);
  }

  const qcmCorrect = selected !== null && choices[selected].correct;

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        onContentSizeChange={() => {
          if (answered || revealed) scrollRef.current?.scrollToEnd({ animated: !reduced });
        }}
      >
        <QuestionCard question={question} />

        {!isQcm && !revealed ? (
          <Text style={styles.hint}>Énonce-la dans ta tête, puis vérifie.</Text>
        ) : null}

        {isQcm ? (
          <View style={styles.choices}>
            {choices.map((choice, index) => (
              <ChoiceButton
                key={index}
                label={choice.texte}
                html={choice.html}
                state={choiceState(index)}
                onPress={() => selectChoice(index)}
              />
            ))}
          </View>
        ) : null}

        {isQcm && selected !== null ? (
          <Feedback
            verdict={qcmCorrect ? 'juste' : 'faux'}
            answer={qcmCorrect ? undefined : answerText}
            answerHtml={answerHtml}
            explication={question.explication}
            explicationHtml={question.explicationHtml}
          />
        ) : null}

        {!isQcm && revealed ? (
          <Feedback
            answer={answerText}
            answerHtml={answerHtml}
            explication={question.explication}
            explicationHtml={question.explicationHtml}
          />
        ) : null}

        {corrected && fiche ? (
          <View style={styles.ficheLink}>
            <TextLink label="Voir la fiche" onPress={() => router.push(`/fiche/${fiche.slug}`)} />
          </View>
        ) : null}

        {corrected ? (
          <TextLink muted label="Signaler une erreur" onPress={() => setReporting(true)} />
        ) : null}
      </ScrollView>

      {thanked ? <Toast message="Merci, c'est noté." onHide={hideThanks} /> : null}
      <ReportSheet
        visible={reporting}
        questionId={question.id}
        onClose={() => setReporting(false)}
        onSent={() => {
          setReporting(false);
          setThanked(true);
        }}
      />

      {/* A QCM not answered yet has no action down here: its answers are the actions. */}
      <View style={[styles.actions, isQcm && !answered && styles.actionsEmpty]}>
        <View style={styles.actionsInner}>
          {answered ? (
            <PrimaryButton label={isLast ? 'Terminer' : 'Suivante'} onPress={onNext} />
          ) : null}
          {!isQcm && !revealed ? (
            <PrimaryButton label="Voir la réponse" onPress={() => setRevealed(true)} />
          ) : null}
          {!isQcm && revealed && !graded ? (
            <View style={styles.row}>
              <View style={styles.flex}>
                <PrimaryButton label="Je savais" onPress={() => grade('juste')} />
              </View>
              <View style={styles.flex}>
                <PrimaryButton
                  label="Je ne savais pas"
                  variant="secondary"
                  onPress={() => grade('a_revoir')}
                />
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    gap: spacing.lg,
    padding: spacing.md,
    paddingBottom: spacing.lg,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  hint: { ...text.body, fontSize: 16, color: colors.muted },
  // Pushed to the bottom of the page while there is room: the answers sit under the thumb.
  choices: { gap: spacing.sm + 2, marginTop: 'auto' },
  actions: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  actionsEmpty: { padding: 0, borderTopWidth: 0 },
  actionsInner: { width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  ficheLink: { alignSelf: 'center', marginBottom: -spacing.md },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
}));
