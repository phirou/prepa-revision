import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ComingSoon } from '../src/components/ComingSoon';
import { ScheduledSession } from '../src/components/ScheduledSession';
import { useBank } from '../src/lib/useBank';
import { createStyles } from '../src/theme';

function goHome() {
  // On web the session URL can be opened directly, with no history to go back to.
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function SessionScreen() {
  const styles = useStyles();
  const bank = useBank();
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {!bank.loaded ? null : bank.questions.length === 0 ? (
        // No question to serve (nothing verified yet, or none in the user's matières): never an
        // empty session.
        <ComingSoon
          onExit={goHome}
          elsewhere={bank.elsewhere}
          onChangeCourse={() => router.replace('/compte')}
        />
      ) : (
        <ScheduledSession
          bank={bank.questions}
          onExit={goHome}
          onCreateAccount={() => router.push('/compte')}
        />
      )}
    </SafeAreaView>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, backgroundColor: colors.background },
}));
