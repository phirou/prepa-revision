import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { Notice } from '../src/components/Notice';
import { PrimaryButton } from '../src/components/PrimaryButton';
import { Screen } from '../src/components/Screen';
import { TextField } from '../src/components/TextField';
import {
  MIN_PASSWORD_LENGTH,
  updatePassword,
  useAuth,
  useLinkError,
  useLinkState,
  validatePassword,
} from '../src/lib/auth';
import { createStyles, text } from '../src/theme';

/**
 * Where the "forgot password" email link lands. Opening the link signs the user in (the
 * Supabase client reads the code in the URL), then this form sets the new password.
 */
export default function NewPasswordScreen() {
  const styles = useStyles();
  const auth = useAuth();
  const link = useLinkState();
  const linkError = useLinkError();
  // Opening the reset link: wait for the session before saying the link is not valid.
  const status = link === 'pending' ? 'loading' : auth.status;
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  async function submit() {
    const problem = validatePassword(password, confirm);
    if (problem) return setError(problem);
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await updatePassword(password);
    setBusy(false);
    if (result.ok) setDone(true);
    else setError(result.message);
  }

  if (done) {
    return (
      <Screen title="Nouveau mot de passe">
        <Notice kind="info">Ton mot de passe est changé. Tu es connecté.</Notice>
        <PrimaryButton label="Revenir à l'accueil" onPress={() => router.replace('/')} />
      </Screen>
    );
  }

  return (
    <Screen title="Nouveau mot de passe">
      {status === 'disabled' ? (
        <Text style={styles.body}>Les comptes ne sont pas activés dans cette version.</Text>
      ) : null}

      {link === 'pending' ? <Text style={styles.body}>Connexion en cours…</Text> : null}

      {status === 'signedOut' ? (
        <>
          <Notice kind="error">
            {linkError ??
              'Ce lien n’est plus valide, ou il a été ouvert sur un autre appareil ou navigateur que celui de la demande.'}
          </Notice>
          <PrimaryButton
            label="Demander un nouveau lien"
            onPress={() => router.replace('/compte')}
          />
        </>
      ) : null}

      {status === 'signedIn' ? (
        <>
          <Text style={styles.body}>Choisis un nouveau mot de passe pour {auth.email}.</Text>
          <TextField
            label={`Nouveau mot de passe (${MIN_PASSWORD_LENGTH} caractères minimum)`}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
          />
          <TextField
            label="Confirme le mot de passe"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
          />
          {error ? <Notice kind="error">{error}</Notice> : null}
          <PrimaryButton label="Changer le mot de passe" onPress={submit} disabled={busy} />
        </>
      ) : null}
    </Screen>
  );
}

const useStyles = createStyles(({ colors }) => ({
  body: { ...text.body, fontSize: 16, lineHeight: 23, color: colors.muted },
}));
