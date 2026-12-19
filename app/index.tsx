import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../src/components/PrimaryButton';
import { sampleQuestions } from '../src/data/sampleQuestions';
import { APP_NAME } from '../src/lib/appConfig';
import { useReviews } from '../src/lib/reviewStore';
import { countDue } from '../src/lib/scheduler';
import { useNow } from '../src/lib/useNow';
import { colors, spacing } from '../src/theme';

function dueLabel(count: number): string {
  return `${count} question${count > 1 ? 's' : ''} à revoir aujourd'hui`;
}

export default function HomeScreen() {
  const { states, loaded } = useReviews();
  const now = useNow();

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{APP_NAME}</Text>
        {/* Empty until the saved progress is read, so a wrong "0" never flashes. */}
        <Text style={styles.due}>
          {loaded ? dueLabel(countDue(sampleQuestions, states, now)) : ''}
        </Text>
      </View>
      <PrimaryButton label="Réviser" onPress={() => router.push('/session')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  header: {
    gap: spacing.sm,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  due: {
    minHeight: 24,
    fontSize: 17,
    lineHeight: 24,
    color: colors.muted,
    textAlign: 'center',
  },
});
