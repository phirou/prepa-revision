import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RevisionSession } from '../src/components/RevisionSession';
import { sampleQuestions } from '../src/data/sampleQuestions';
import { colors } from '../src/theme';

function goHome() {
  // On web the session URL can be opened directly, with no history to go back to.
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function SessionScreen() {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* DEV placeholders (statut "a_valider") until the validated bank exists. */}
      <RevisionSession questions={sampleQuestions} onExit={goHome} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
});
