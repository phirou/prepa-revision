import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { useInsets } from '../lib/useInsets';
import { createStyles, maxContentWidth, spacing, text } from '../theme';
import { TextLink } from './TextLink';

/** Back if there is somewhere to go back to, home otherwise (page opened from a link). */
export function goBackOrHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

type Props = {
  title: string;
  children: ReactNode;
  /** A screen reached from another one gets a back link; a tab does not. */
  back?: boolean;
  /** When "back" is a step inside the screen rather than the previous screen. */
  backLabel?: string;
  onBack?: () => void;
};

/** A screen made of a title and scrollable content (account, privacy, progression…). */
export function Screen({ title, children, back = true, backLabel, onBack }: Props) {
  const styles = useStyles();
  const insets = useInsets();
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xl + insets.bottom }]}
        keyboardShouldPersistTaps="handled"
      >
        {back ? (
          <View style={styles.back}>
            <TextLink label={backLabel ?? '‹ Retour'} onPress={onBack ?? goBackOrHome} />
          </View>
        ) : null}
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    gap: spacing.md,
    padding: spacing.md,
    paddingTop: spacing.lg,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  back: { alignSelf: 'flex-start', marginTop: -spacing.md },
  title: { ...text.title, color: colors.text },
}));
