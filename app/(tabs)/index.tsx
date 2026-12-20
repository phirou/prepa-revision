import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { Card } from '../../src/components/Card';
import { LevelMeter } from '../../src/components/LevelMeter';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { StreakChip } from '../../src/components/StreakChip';
import { TextLink } from '../../src/components/TextLink';
import { sampleQuestions } from '../../src/data/sampleQuestions';
import { APP_NAME } from '../../src/lib/appConfig';
import { useAuth } from '../../src/lib/auth';
import { useReviews } from '../../src/lib/reviewStore';
import { countDue } from '../../src/lib/scheduler';
import { useInsets } from '../../src/lib/useInsets';
import { useNow } from '../../src/lib/useNow';
import { useProgress } from '../../src/lib/useProgress';
import { createStyles, maxContentWidth, spacing, text } from '../../src/theme';

function dueLabel(count: number): string {
  return `${count} question${count > 1 ? 's' : ''} à revoir aujourd'hui`;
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

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.appName}>{APP_NAME}</Text>
        {/* Empty until the saved progress is read, so a wrong "0" never flashes. */}
        <Text style={styles.due} accessibilityRole="header">
          {loaded ? dueLabel(countDue(sampleQuestions, states, now)) : ''}
        </Text>
        {progress.loaded ? (
          <>
            <StreakChip streaks={progress.streaks} />
            <Card>
              <LevelMeter level={progress.level} />
            </Card>
          </>
        ) : null}
      </ScrollView>

      <View style={styles.actions}>
        <PrimaryButton size="hero" label="Réviser" onPress={() => router.push('/session')} />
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
  actions: { gap: spacing.xs, padding: spacing.md, paddingBottom: spacing.md },
}));
