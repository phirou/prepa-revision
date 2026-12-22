import { router } from 'expo-router';
import { Text } from 'react-native';

import { AccountForms } from '../../src/components/AccountForms';
import { AccountPanel } from '../../src/components/AccountPanel';
import { Card } from '../../src/components/Card';
import { ChoiceChips } from '../../src/components/ChoiceChips';
import { Notice } from '../../src/components/Notice';
import { ParcoursPicker } from '../../src/components/ParcoursPicker';
import { Screen } from '../../src/components/Screen';
import { TextLink } from '../../src/components/TextLink';
import { EMAIL_CONFIRMED_MESSAGE, useAuth, useLinkState } from '../../src/lib/auth';
import { setParcours, useOnboarding } from '../../src/lib/onboarding';
import { setThemePreference, THEME_OPTIONS, useThemePreference } from '../../src/lib/themeStore';
import { createStyles, spacing, text } from '../../src/theme';

/**
 * Compte: the optional account, then the settings of this device (appearance, course).
 * The app works the same without ever opening this screen.
 */
export default function CompteScreen() {
  const styles = useStyles();
  const auth = useAuth();
  const link = useLinkState();
  const theme = useThemePreference();
  const onboarding = useOnboarding();
  // Opening the confirmation link: wait for the session before showing any form.
  const status = link === 'pending' ? 'loading' : auth.status;

  return (
    <Screen title="Compte" back={false}>
      {link === 'pending' ? <Text style={styles.body}>Connexion en cours…</Text> : null}

      {auth.status === 'disabled' ? (
        <Text style={styles.body}>
          Les comptes ne sont pas activés dans cette version. Ta progression reste enregistrée sur
          cet appareil.
        </Text>
      ) : null}

      {status === 'signedOut' && link === 'failed' ? (
        <>
          {/* The link was opened in another browser, or twice: the email is confirmed anyway. */}
          <Notice kind="info">{EMAIL_CONFIRMED_MESSAGE}</Notice>
          <AccountForms initialMode="connexion" />
        </>
      ) : null}

      {status === 'signedOut' && link !== 'failed' ? (
        <>
          <Text style={styles.body}>
            Optionnel : un compte garde ta progression et la retrouve sur tes autres appareils.
          </Text>
          <AccountForms />
        </>
      ) : null}

      {status === 'signedIn' ? <AccountPanel email={auth.email} /> : null}

      <Text style={styles.section} accessibilityRole="header">
        Apparence
      </Text>
      <ChoiceChips
        layout="segmented"
        label="Apparence"
        options={THEME_OPTIONS}
        value={theme}
        onChange={(choice) => void setThemePreference(choice)}
      />
      <Text style={styles.note}>Automatique suit le réglage clair ou sombre de ton appareil.</Text>

      <Text style={styles.section} accessibilityRole="header">
        Parcours
      </Text>
      <Card>
        <ParcoursPicker value={onboarding.parcours} onChange={(next) => void setParcours(next)} />
      </Card>
      <Text style={styles.note}>
        L’apparence, la filière et les matières restent sur cet appareil. Ils ne sont pas liés à ton
        compte.
      </Text>

      {__DEV__ ? (
        <>
          {/* Development only: Metro removes this block from a production bundle. */}
          <Text style={styles.section} accessibilityRole="header">
            Développement
          </Text>
          <TextLink label="Relecture des brouillons" onPress={() => router.push('/relecture')} />
          <Text style={styles.note}>
            Visible sur ton ordinateur seulement, jamais dans l’app publiée.
          </Text>
        </>
      ) : null}

      <TextLink muted label="Confidentialité" onPress={() => router.push('/confidentialite')} />
    </Screen>
  );
}

const useStyles = createStyles(({ colors }) => ({
  body: { ...text.body, fontSize: 16, lineHeight: 23, color: colors.muted },
  section: { ...text.heading, color: colors.text, marginTop: spacing.md },
  note: { ...text.caption, color: colors.muted },
}));
