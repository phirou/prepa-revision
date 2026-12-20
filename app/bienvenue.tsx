import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Onboarding } from '../src/components/Onboarding';
import { createStyles } from '../src/theme';

/** The welcome of a first launch (opened by app/_layout.tsx, once). */
export default function WelcomeScreen() {
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Onboarding onDone={() => router.replace('/')} />
    </SafeAreaView>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, backgroundColor: colors.background },
}));
