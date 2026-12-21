import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '../../src/components/Card';
import { emptyMessage } from '../../src/components/ComingSoon';
import { EmptyState } from '../../src/components/EmptyState';
import { LevelMeter } from '../../src/components/LevelMeter';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { ProgressBar } from '../../src/components/ProgressBar';
import { Screen } from '../../src/components/Screen';
import { Stamp } from '../../src/components/Stamp';
import { StreakChip } from '../../src/components/StreakChip';
import { matiereLabel } from '../../src/lib/catalog';
import { useOnboarding } from '../../src/lib/onboarding';
import type { Badge, BadgeId } from '../../src/lib/progress';
import { useBank } from '../../src/lib/useBank';
import { useProgress } from '../../src/lib/useProgress';
import { createStyles, minTouch, radius, spacing, text } from '../../src/theme';

function days(count: number): string {
  return count <= 1 ? `${count} jour` : `${count} jours`;
}

/** Progression: level and streak, mastery per chapter, badges. All derived, nothing to edit. */
export default function ProgressScreen() {
  const styles = useStyles();
  const progress = useProgress();
  const bank = useBank();
  const { parcours } = useOnboarding();
  const [openBadge, setOpenBadge] = useState<BadgeId | null>(null);

  // Nothing is drawn until the saved progress is read, so a returning user never sees zeros.
  if (!progress.loaded) {
    return (
      <Screen title="Progression" back={false}>
        {null}
      </Screen>
    );
  }

  const isNew = progress.totals.answers === 0;
  // No question to serve yet (nothing verified): nothing to revise, no chapter to show.
  const noContent = progress.mastery.length === 0;
  const nothing = emptyMessage(bank.elsewhere);
  const detail = progress.badges.find((badge) => badge.id === openBadge);
  // One section per matière the user chose, with the chapters that have questions.
  const matiereOf = new Map(bank.chapters.map((chapter) => [chapter.id, chapter.matiere]));
  const sections = parcours.matieres.map((matiere) => ({
    matiere,
    rows: progress.mastery.filter(({ chapter }) => matiereOf.get(chapter.id) === matiere),
  }));

  return (
    <Screen title="Progression" back={false}>
      {isNew && noContent ? (
        <EmptyState title={nothing.title} body={nothing.body} />
      ) : isNew ? (
        <EmptyState
          title="Ta progression commence ici"
          body="Fais une première session : tu gagnes des XP à chaque réponse, et tes chapitres se remplissent au fil des révisions."
        >
          <PrimaryButton label="Réviser" onPress={() => router.push('/session')} />
        </EmptyState>
      ) : (
        <Card>
          <LevelMeter level={progress.level} />
          <Text style={styles.total}>{progress.xp} XP au total</Text>
          <View style={styles.streakRow}>
            <StreakChip streaks={progress.streaks} />
            <Text style={styles.best}>Record : {days(progress.streaks.best)}</Text>
          </View>
        </Card>
      )}

      <Text style={styles.section} accessibilityRole="header">
        Maîtrise par chapitre
      </Text>
      {sections.map(({ matiere, rows }) => (
        <View key={matiere} style={styles.matiere}>
          <Text style={styles.matiereName} accessibilityRole="header">
            {matiereLabel(matiere)}
          </Text>
          <Card style={styles.chapters}>
            {rows.length === 0 ? (
              <Text style={styles.note}>
                Les chapitres apparaîtront ici avec les premières questions.
              </Text>
            ) : null}
            {rows.map(({ chapter, percent, mastered, total }) => (
              <View key={chapter.id} style={styles.chapter}>
                <View style={styles.chapterRow}>
                  <Text style={styles.chapterName}>{chapter.nom}</Text>
                  <Text style={styles.percent}>{percent} %</Text>
                </View>
                <ProgressBar
                  tone="success"
                  value={percent / 100}
                  label={`${chapter.nom} : ${mastered} sur ${total} questions maîtrisées`}
                />
              </View>
            ))}
          </Card>
        </View>
      ))}
      <Text style={styles.note}>
        Une question est maîtrisée après plusieurs bonnes réponses espacées dans le temps.
      </Text>

      <Text style={styles.section} accessibilityRole="header">
        Badges
      </Text>
      <View style={styles.badges}>
        {progress.badges.map((badge) => (
          <BadgeButton
            key={badge.id}
            badge={badge}
            open={badge.id === openBadge}
            onPress={() => setOpenBadge(badge.id === openBadge ? null : badge.id)}
          />
        ))}
      </View>
      {detail ? (
        <Card>
          <Text style={styles.detailName}>{detail.name}</Text>
          <Text style={styles.detailHow} accessibilityLiveRegion="polite">
            {detail.unlocked ? `Obtenu. ${detail.how}` : detail.how}
          </Text>
        </Card>
      ) : (
        <Text style={styles.note}>Touche un badge pour voir comment l’obtenir.</Text>
      )}
    </Screen>
  );
}

function BadgeButton({
  badge,
  open,
  onPress,
}: {
  badge: Badge;
  open: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${badge.name}, ${badge.unlocked ? 'obtenu' : 'pas encore obtenu'}`}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={[styles.badge, open && styles.badgeOpen]}
    >
      <Stamp mark={badge.mark} unlocked={badge.unlocked} />
      <Text style={[styles.badgeName, !badge.unlocked && styles.badgeLocked]}>{badge.name}</Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) => ({
  total: { ...text.caption, color: colors.muted },
  streakRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  best: { ...text.caption, fontSize: 15, color: colors.muted },
  section: { ...text.heading, color: colors.text, marginTop: spacing.md },
  matiere: { gap: spacing.sm },
  matiereName: { ...text.bodyStrong, color: colors.muted },
  chapters: { gap: spacing.md },
  chapter: { gap: spacing.sm },
  chapterRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  chapterName: { ...text.bodyStrong, flex: 1, color: colors.text },
  percent: { ...text.bodyStrong, color: colors.muted },
  note: { ...text.caption, color: colors.muted },
  badges: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.sm },
  // Three per row; each one is a tap target far larger than 44 px.
  badge: {
    width: '33.33%',
    minHeight: minTouch,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
  },
  badgeOpen: { backgroundColor: colors.track },
  badgeName: { ...text.captionStrong, color: colors.text, textAlign: 'center' },
  badgeLocked: { ...text.caption, color: colors.muted },
  detailName: { ...text.bodyStrong, color: colors.text },
  detailHow: { ...text.body, fontSize: 16, lineHeight: 23, color: colors.muted },
}));
