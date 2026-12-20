import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { AccountForms } from '../src/components/AccountForms';
import { AccountPanel } from '../src/components/AccountPanel';
import { Screen } from '../src/components/Screen';
import { TextLink } from '../src/components/TextLink';
import { useAuth } from '../src/lib/auth';
import { colors } from '../src/theme';

/** The optional account. The app works the same without ever opening this screen. */
export default function CompteScreen() {
  const auth = useAuth();

  return (
    <Screen title="Compte">
      {auth.status === 'disabled' ? (
        <Text style={styles.body}>
          Les comptes ne sont pas activés dans cette version. Ta progression reste enregistrée sur
          cet appareil.
        </Text>
      ) : null}

      {auth.status === 'signedOut' ? (
        <>
          <Text style={styles.body}>
            Optionnel : un compte garde ta progression et la retrouve sur tes autres appareils.
          </Text>
          <AccountForms />
        </>
      ) : null}

      {auth.status === 'signedIn' ? <AccountPanel email={auth.email} /> : null}

      <TextLink muted label="Confidentialité" onPress={() => router.push('/confidentialite')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { color: colors.muted, fontSize: 16, lineHeight: 23 },
});
