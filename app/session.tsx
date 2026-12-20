import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ScheduledSession } from '../src/components/ScheduledSession';
import { sampleQuestions } from '../src/data/sampleQuestions';
import { createStyles } from '../src/theme';

function goHome() {
  // On web the session URL can be opened directly, with no history to go back to.
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function SessionScreen() {
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* DEV placeholders (statut "a_valider") until the validated bank exists. */}
      <ScheduledSession
        bank={sampleQuestions}
        onExit={goHome}
        onCreateAccount={() => router.push('/compte')}
      />
    </SafeAreaView>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, backgroundColor: colors.background },
}));
