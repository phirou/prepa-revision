import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '../src/components/PrimaryButton';
import { TextLink } from '../src/components/TextLink';
import { sampleQuestions } from '../src/data/sampleQuestions';
import { APP_NAME } from '../src/lib/appConfig';
import { useAuth } from '../src/lib/auth';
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
  const auth = useAuth();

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
      <View style={styles.links}>
        {/* The account is optional, and hidden altogether in a build without Supabase keys. */}
        {auth.status !== 'disabled' ? (
          <TextLink
            label={auth.status === 'signedIn' ? 'Mon compte' : 'Compte (optionnel)'}
            onPress={() => router.push('/compte')}
          />
        ) : null}
        <TextLink muted label="Confidentialité" onPress={() => router.push('/confidentialite')} />
      </View>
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
  links: {
    alignItems: 'center',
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
