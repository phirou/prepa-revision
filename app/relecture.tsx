import { Redirect } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '../src/components/Card';
import { CommandLine, MONO } from '../src/components/CommandLine';
import { EmptyState } from '../src/components/EmptyState';
import { LibraryCard } from '../src/components/LibraryCard';
import { MathText } from '../src/components/MathText';
import { Screen } from '../src/components/Screen';
import { TextLink } from '../src/components/TextLink';
import { MATIERES } from '../src/lib/catalog';
import {
  reviewChapters,
  reviewLabel,
  verifyChapterCommand,
  verifyCommand,
  type ReviewChapter,
} from '../src/lib/review';
import type { Question } from '../src/lib/types';
import { createStyles, minTouch, radius, spacing, text } from '../src/theme';

/**
 * Relecture: every draft of a chapter on one page, with its answers, so that Léo can check a
 * chapter in one sitting and mark it as verified. Development only: in production there is no
 * draft in the app at all, and this address goes back home.
 */
export default function RelectureScreen() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Relecture />;
}

function Relecture() {
  const chapters = useMemo(() => reviewChapters(), []);
  const [chapterId, setChapterId] = useState<string | null>(null);
  const open = chapters.find((entry) => entry.chapter.id === chapterId);

  if (open) return <ChapterReview entry={open} onClose={() => setChapterId(null)} />;
  return <ChapterList chapters={chapters} onOpen={setChapterId} />;
}

type ListProps = { chapters: ReviewChapter[]; onOpen: (chapterId: string) => void };

function ChapterList({ chapters, onOpen }: ListProps) {
  const styles = useStyles();
  return (
    <Screen title="Relecture">
      <Text style={styles.intro}>
        Les brouillons de content/, chapitre par chapitre. Rien de ce qui est ici n’est visible dans
        l’app publiée tant que tu ne l’as pas vérifié.
      </Text>
      {chapters.length === 0 ? (
        <EmptyState
          title="Rien à relire"
          body="Aucun brouillon dans content/. Pour importer ceux de _brouillons/, lance cette commande puis recharge la page."
        >
          <CommandLine command="npm run content:import" />
        </EmptyState>
      ) : null}
      {MATIERES.map((matiere) => {
        const mine = chapters.filter((entry) => entry.chapter.matiere === matiere.id);
        if (mine.length === 0) return null;
        return (
          <View key={matiere.id} style={styles.group}>
            <Text style={styles.section} accessibilityRole="header">
              {matiere.label}
            </Text>
            {mine.map((entry) => (
              <Pressable
                key={entry.chapter.id}
                accessibilityRole="button"
                accessibilityLabel={`${entry.chapter.nom} : ${reviewLabel(entry)}`}
                onPress={() => onOpen(entry.chapter.id)}
                style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
              >
                <Text style={styles.rowTitle}>{entry.chapter.nom}</Text>
                <Text style={styles.rowCount}>{reviewLabel(entry)}</Text>
                <Text style={styles.id}>{entry.chapter.id}</Text>
              </Pressable>
            ))}
          </View>
        );
      })}
    </Screen>
  );
}

type ChapterProps = { entry: ReviewChapter; onClose: () => void };

function ChapterReview({ entry, onClose }: ChapterProps) {
  const styles = useStyles();
  const { chapter, questions, items, verifiedQuestions } = entry;
  return (
    <Screen title={chapter.nom} back={false}>
      <View style={styles.back}>
        <TextLink label="‹ Tous les chapitres" onPress={onClose} />
      </View>
      <Text style={styles.id} selectable>
        {chapter.id}
      </Text>
      <Text style={styles.intro}>
        {reviewLabel(entry)}
        {verifiedQuestions > 0
          ? `. ${verifiedQuestions} question${verifiedQuestions > 1 ? 's' : ''} déjà vérifiée${verifiedQuestions > 1 ? 's' : ''}.`
          : '.'}
      </Text>

      {items.length > 0 ? (
        <View style={styles.group}>
          <Text style={styles.section} accessibilityRole="header">
            Fiche et animations
          </Text>
          <Text style={styles.note}>Ouvre chacune, lis-la en entier, puis lance sa commande.</Text>
          {items.map((item) => (
            <View key={`${item.kind}-${item.slug}`} style={styles.item}>
              <LibraryCard item={item} />
              <CommandLine command={verifyCommand(item.slug)} />
            </View>
          ))}
        </View>
      ) : null}

      {questions.length > 0 ? (
        <View style={styles.group}>
          <Text style={styles.section} accessibilityRole="header">
            Questions
          </Text>
          {questions.map((question, index) => (
            <QuestionReview
              key={question.id}
              question={question}
              position={`${index + 1} / ${questions.length}`}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.group}>
        <Text style={styles.section} accessibilityRole="header">
          Tout est bon ?
        </Text>
        <Text style={styles.note}>
          Une seule commande marque tout le chapitre comme vérifié. Elle liste ce qu’elle va marquer
          et te demande de confirmer.
        </Text>
        <CommandLine command={verifyChapterCommand(chapter.id)} />
      </View>
    </Screen>
  );
}

type QuestionProps = { question: Question; position: string };

/** One draft question with everything a session hides: the answer, the traps, the explanation. */
function QuestionReview({ question, position }: QuestionProps) {
  const styles = useStyles();
  const isQcm = question.type === 'qcm';
  return (
    <Card style={styles.question}>
      <View style={styles.top}>
        <Text style={styles.kind}>{isQcm ? 'QCM' : 'Question de cours'}</Text>
        <Text style={styles.meta}>
          {position}, difficulté {question.difficulte} sur 5
        </Text>
      </View>
      <Text style={styles.id} selectable>
        {question.id}
      </Text>
      <MathText
        text={question.enonce}
        html={question.enonceHtml}
        style={styles.enonce}
        accessibilityRole="header"
      />

      {isQcm ? (
        <View style={styles.choices}>
          {question.choices.map((choice, index) => (
            <View key={index} style={[styles.choice, choice.correct && styles.right]}>
              <MathText
                text={choice.texte}
                html={choice.html}
                prefix={choice.correct ? '✓  ' : '✗  '}
                style={[styles.choiceText, choice.correct && styles.rightText]}
              />
              <Text style={[styles.trap, choice.correct && styles.rightText]}>
                {choice.correct
                  ? 'Bonne réponse'
                  : `Erreur visée : ${choice.error_type ?? 'non précisée'}`}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={[styles.choice, styles.right]}>
          <Text style={[styles.trap, styles.rightText]}>Réponse attendue</Text>
          {question.choices.map((choice, index) => (
            <MathText
              key={index}
              text={choice.texte}
              html={choice.html}
              style={[styles.choiceText, styles.rightText]}
            />
          ))}
        </View>
      )}

      <View style={styles.block}>
        <Text style={styles.label}>Explication</Text>
        <MathText text={question.explication} html={question.explicationHtml} style={styles.body} />
      </View>
      <Text style={styles.meta}>
        Source : {question.source ?? 'non précisée'}. Licence : {question.licence ?? 'non précisée'}
        .
      </Text>
      <CommandLine command={verifyCommand(question.id)} />
    </Card>
  );
}

const useStyles = createStyles(({ colors }) => ({
  intro: { ...text.body, color: colors.muted },
  note: { ...text.caption, color: colors.muted },
  group: { gap: spacing.sm, marginTop: spacing.sm },
  section: { ...text.heading, color: colors.text },
  back: { alignSelf: 'flex-start', marginTop: -spacing.md, marginBottom: -spacing.sm },
  id: { fontFamily: MONO, fontSize: 13, lineHeight: 19, color: colors.muted },

  row: {
    gap: 2,
    minHeight: minTouch,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowPressed: { backgroundColor: colors.accentSoft },
  rowTitle: { ...text.bodyStrong, color: colors.text },
  rowCount: { ...text.caption, color: colors.text },

  item: { gap: spacing.sm },
  question: { gap: spacing.sm, padding: spacing.md },
  top: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  kind: {
    ...text.captionStrong,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: 'hidden',
    color: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  meta: { ...text.caption, color: colors.muted },
  enonce: { ...text.bodyStrong, color: colors.text },
  choices: { gap: spacing.sm },
  // A wrong choice is a hairline box; the right one is filled, marked ✓ and named.
  choice: {
    gap: 2,
    padding: spacing.sm + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  right: { borderColor: colors.success, backgroundColor: colors.successSoft },
  choiceText: { ...text.body, color: colors.text },
  rightText: { color: colors.text },
  trap: { ...text.caption, color: colors.muted },
  block: { gap: 2 },
  label: { ...text.captionStrong, color: colors.muted },
  body: { ...text.body, color: colors.text },
}));
