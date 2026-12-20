import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';

import type { QuestionResult } from '../lib/session';
import type { Question } from '../lib/types';
import { colors, spacing } from '../theme';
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

/**
 * One question: content scrolls, actions stay anchored at the bottom (one-thumb use).
 * Render it with `key={question.id}` so its local state resets for each question.
 */
export function QuestionStep({ question, isLast, onResult, onNext }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [graded, setGraded] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [thanked, setThanked] = useState(false);
  const hideThanks = useCallback(() => setThanked(false), []);
  const scrollRef = useRef<ScrollViewInstance>(null);

  const isQcm = question.type === 'qcm';
  const answered = isQcm ? selected !== null : graded;
  /** The correction (answer + explanation) is on screen: the moment an error can be spotted. */
  const corrected = isQcm ? selected !== null : revealed;
  const correctChoices = question.choices.filter((c) => c.correct);
  const answerText = correctChoices.map((c) => c.texte).join(' · ');

  function choiceState(index: number): ChoiceState {
    if (selected === null) return 'idle';
    if (question.choices[index].correct) return 'correct';
    return index === selected ? 'wrong' : 'locked';
  }

  function selectChoice(index: number) {
    if (selected !== null) return;
    setSelected(index);
    onResult(question.choices[index].correct ? 'juste' : 'a_revoir');
  }

  function grade(result: QuestionResult) {
    setGraded(true);
    onResult(result);
  }

  const qcmCorrect = selected !== null && question.choices[selected].correct;

  return (
    <View style={styles.container}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        onContentSizeChange={() => {
          if (answered || revealed) scrollRef.current?.scrollToEnd({ animated: true });
        }}
      >
        <QuestionCard question={question} />

        {!isQcm && !revealed ? (
          <Text style={styles.hint}>Énonce-la dans ta tête, puis vérifie.</Text>
        ) : null}

        {isQcm ? (
          <View style={styles.choices}>
            {question.choices.map((choice, index) => (
              <ChoiceButton
                key={index}
                label={choice.texte}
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
            explication={question.explication}
          />
        ) : null}

        {!isQcm && revealed ? (
          <Feedback answer={answerText} explication={question.explication} />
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

      <View style={styles.actions}>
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
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { gap: spacing.lg, padding: spacing.md, paddingBottom: spacing.lg },
  hint: { color: colors.muted, fontSize: 16, textAlign: 'center' },
  choices: { gap: spacing.sm },
  actions: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
