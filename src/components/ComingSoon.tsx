import { Text, View } from 'react-native';

import { createStyles, maxContentWidth, spacing, text } from '../theme';
import { PrimaryButton } from './PrimaryButton';

export const COMING_SOON_TITLE = 'Le contenu arrive bientôt';
export const COMING_SOON_BODY =
  'Les questions sont en cours de relecture. Elles arrivent ici dès qu’elles sont vérifiées.';

type Props = { onExit: () => void };

/** A session opened while there is no question to serve yet: a clear message, a way back. */
export function ComingSoon({ onExit }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {COMING_SOON_TITLE}
        </Text>
        <Text style={styles.body}>{COMING_SOON_BODY}</Text>
      </View>
      <View style={styles.actions}>
        <PrimaryButton label="Revenir à l'accueil" onPress={onExit} />
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  content: { flex: 1, justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  title: { ...text.title, color: colors.text },
  body: { ...text.body, color: colors.muted },
  actions: { padding: spacing.md },
}));
