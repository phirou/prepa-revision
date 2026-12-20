import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, spacing } from '../theme';
import { TextLink } from './TextLink';

/** Back if there is somewhere to go back to, home otherwise (page opened from a link). */
export function goBackOrHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

type Props = { title: string; children: ReactNode };

/** A secondary screen (account, privacy): a back link, a title, scrollable content. */
export function Screen({ title, children }: Props) {
  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.back}>
          <TextLink label="‹ Retour" onPress={goBackOrHome} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    gap: spacing.md,
    padding: spacing.md,
    paddingBottom: spacing.xl,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  back: { alignSelf: 'flex-start' },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
});
