import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { AccountForms } from '../src/components/AccountForms';
import { AccountPanel } from '../src/components/AccountPanel';
import { Notice } from '../src/components/Notice';
import { Screen } from '../src/components/Screen';
import { TextLink } from '../src/components/TextLink';
import { EMAIL_CONFIRMED_MESSAGE, useAuth, useLinkState } from '../src/lib/auth';
import { colors } from '../src/theme';

/** The optional account. The app works the same without ever opening this screen. */
export default function CompteScreen() {
  const auth = useAuth();
  const link = useLinkState();
  // Opening the confirmation link: wait for the session before showing any form.
  const status = link === 'pending' ? 'loading' : auth.status;

  return (
    <Screen title="Compte">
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

      <TextLink muted label="Confidentialité" onPress={() => router.push('/confidentialite')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { color: colors.muted, fontSize: 16, lineHeight: 23 },
});
