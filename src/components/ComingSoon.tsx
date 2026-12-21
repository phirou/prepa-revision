import { Text, View } from 'react-native';

import { createStyles, maxContentWidth, spacing, text } from '../theme';
import { PrimaryButton } from './PrimaryButton';
import { TextLink } from './TextLink';

export const COMING_SOON_TITLE = 'Le contenu arrive bientôt';
export const COMING_SOON_BODY =
  'Les questions sont en cours de relecture. Elles arrivent ici dès qu’elles sont vérifiées.';
/** There are questions, but none in the matières the user chose. */
export const ELSEWHERE_TITLE = 'Pas encore de questions dans tes matières';
export const ELSEWHERE_BODY =
  'Il y en a déjà dans d’autres matières. Tu peux changer ton choix dans Compte.';
export const ELSEWHERE_LINK = 'Changer mes matières';

/** What to say when there is no question to serve. */
export function emptyMessage(elsewhere: boolean): { title: string; body: string } {
  return elsewhere
    ? { title: ELSEWHERE_TITLE, body: ELSEWHERE_BODY }
    : { title: COMING_SOON_TITLE, body: COMING_SOON_BODY };
}

type Props = {
  onExit: () => void;
  /** Questions exist in other matières: offer to change the choice. */
  elsewhere?: boolean;
  onChangeCourse?: () => void;
};

/** A session opened while there is no question to serve yet: a clear message, a way back. */
export function ComingSoon({ onExit, elsewhere = false, onChangeCourse }: Props) {
  const styles = useStyles();
  const message = emptyMessage(elsewhere);
  return (
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {message.title}
        </Text>
        <Text style={styles.body}>{message.body}</Text>
      </View>
      <View style={styles.actions}>
        <PrimaryButton label="Revenir à l'accueil" onPress={onExit} />
        {elsewhere && onChangeCourse ? (
          <TextLink muted label={ELSEWHERE_LINK} onPress={onChangeCourse} />
        ) : null}
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  content: { flex: 1, justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  title: { ...text.title, color: colors.text },
  body: { ...text.body, color: colors.muted },
  actions: { gap: spacing.xs, padding: spacing.md },
}));
