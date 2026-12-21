import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { Card } from '../../src/components/Card';
import { COMING_SOON_BODY, COMING_SOON_TITLE } from '../../src/components/ComingSoon';
import { LevelMeter } from '../../src/components/LevelMeter';
import { LibraryCard } from '../../src/components/LibraryCard';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { StreakChip } from '../../src/components/StreakChip';
import { TextLink } from '../../src/components/TextLink';
import { APP_NAME } from '../../src/lib/appConfig';
import { useAuth } from '../../src/lib/auth';
import type { Bank } from '../../src/lib/bank';
import { currentChapterId, verifiedItems, type LibraryItem } from '../../src/lib/library';
import { useReviews } from '../../src/lib/reviewStore';
import { countDue, type ReviewStates } from '../../src/lib/scheduler';
import { useBank } from '../../src/lib/useBank';
import { useInsets } from '../../src/lib/useInsets';
import { useNow } from '../../src/lib/useNow';
import { useProgress } from '../../src/lib/useProgress';
import { createStyles, maxContentWidth, spacing, text } from '../../src/theme';

function dueLabel(count: number): string {
  return `${count} question${count > 1 ? 's' : ''} à revoir aujourd'hui`;
}

/** At most two verified items of the chapter in progress, for a day with nothing due. */
function toRead(bank: Bank, states: ReviewStates, now: Date): LibraryItem[] {
  const chapter = currentChapterId(bank.questions, bank.chapters, states, now);
  return chapter ? verifiedItems(chapter).slice(0, 2) : [];
}

/**
 * Réviser, the home. What is there to do today sits at the top; the one action of the screen,
 * "Réviser", is anchored at the bottom, under the thumb.
 */
export default function HomeScreen() {
  const styles = useStyles();
  const insets = useInsets();
  const { states, loaded } = useReviews();
  const now = useNow();
  const auth = useAuth();
  const progress = useProgress();
  const bank = useBank();
  const ready = loaded && bank.loaded;
  // No question to serve yet (nothing verified): said plainly, and no session to start.
  const empty = ready && bank.questions.length === 0;
  const due = ready && !empty ? countDue(bank.questions, states, now) : null;
  // Nothing to revise today: the empty middle offers something to read instead.
  const reading = due === 0 ? toRead(bank, states, now) : [];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.appName}>{APP_NAME}</Text>
        {/* Empty until the saved progress is read, so a wrong "0" never flashes. */}
        <Text style={styles.due} accessibilityRole="header">
          {empty ? COMING_SOON_TITLE : due === null ? '' : dueLabel(due)}
        </Text>
        {empty ? <Text style={styles.soon}>{COMING_SOON_BODY}</Text> : null}
        {progress.loaded ? (
          <>
            <StreakChip streaks={progress.streaks} />
            <Card>
              <LevelMeter level={progress.level} />
            </Card>
          </>
        ) : null}
        {reading.length > 0 ? (
          <View style={styles.reading}>
            <Text style={styles.readingTitle} accessibilityRole="header">
              À lire dans le métro
            </Text>
            {reading.map((item) => (
              <LibraryCard key={`${item.kind}:${item.slug}`} item={item} />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.actions}>
        {empty ? null : (
          <PrimaryButton size="hero" label="Réviser" onPress={() => router.push('/session')} />
        )}
        {/* The account is optional: said once, quietly, to someone who has none. */}
        {auth.status === 'signedOut' ? (
          <TextLink muted label="Compte (optionnel)" onPress={() => router.push('/compte')} />
        ) : null}
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: {
    flex: 1,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    backgroundColor: colors.background,
  },
  content: { gap: spacing.md, padding: spacing.md, paddingTop: spacing.lg },
  appName: { ...text.captionStrong, fontSize: 15, color: colors.accent },
  due: { ...text.display, minHeight: 80, color: colors.text, marginBottom: spacing.sm },
  soon: { ...text.body, color: colors.muted, marginTop: -spacing.sm },
  reading: { gap: spacing.sm + 2, marginTop: spacing.sm },
  readingTitle: { ...text.heading, color: colors.text },
  actions: { gap: spacing.xs, padding: spacing.md, paddingBottom: spacing.md },
}));
