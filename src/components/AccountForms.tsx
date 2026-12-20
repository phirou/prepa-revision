import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import {
  MIN_PASSWORD_LENGTH,
  requestPasswordReset,
  signIn,
  signUp,
  useLinkError,
  validateEmail,
  validateSignUp,
} from '../lib/auth';
import { createStyles, spacing } from '../theme';
import { Checkbox } from './Checkbox';
import { Notice } from './Notice';
import { PrimaryButton } from './PrimaryButton';
import { TextField } from './TextField';
import { TextLink } from './TextLink';

type Mode = 'inscription' | 'connexion' | 'oubli';
type Message = { kind: 'error' | 'info'; text: string };

/** Signed out: create an account, sign in, or ask for a password-reset link. */
export function AccountForms({ initialMode = 'inscription' }: { initialMode?: Mode }) {
  const styles = useStyles();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  // Only gates the button. Never sent, never stored.
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const linkError = useLinkError();

  function switchTo(next: Mode) {
    setMode(next);
    setMessage(null);
    setPassword('');
    setConfirm('');
  }

  async function run(action: () => Promise<Message | null>) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const result = await action();
    setBusy(false);
    setMessage(result);
  }

  function submitSignUp() {
    const problem = validateSignUp({ email, password, confirm, accepted });
    if (problem) return setMessage({ kind: 'error', text: problem });
    void run(async () => {
      const result = await signUp(email, password);
      if (!result.ok) return { kind: 'error', text: result.message };
      // Without email confirmation the session starts at once and this form disappears.
      if (!result.needsConfirmation) return null;
      return {
        kind: 'info',
        text: `Presque fini : ouvre le lien de confirmation envoyé à ${email.trim()}, sur cet appareil.`,
      };
    });
  }

  function submitSignIn() {
    const problem = validateEmail(email) ?? (password ? null : 'Entre ton mot de passe.');
    if (problem) return setMessage({ kind: 'error', text: problem });
    void run(async () => {
      const result = await signIn(email, password);
      return result.ok ? null : { kind: 'error', text: result.message };
    });
  }

  function submitReset() {
    const problem = validateEmail(email);
    if (problem) return setMessage({ kind: 'error', text: problem });
    void run(async () => {
      const result = await requestPasswordReset(email);
      if (!result.ok) return { kind: 'error', text: result.message };
      return {
        kind: 'info',
        text: 'Si un compte existe avec cet e-mail, un lien vient d’être envoyé. Ouvre-le sur cet appareil.',
      };
    });
  }

  const emailField = (
    <TextField
      label="E-mail"
      value={email}
      onChangeText={setEmail}
      keyboardType="email-address"
      autoComplete="email"
      textContentType="emailAddress"
      inputMode="email"
    />
  );

  return (
    <View style={styles.form}>
      {linkError && !message ? <Notice kind="error">{linkError}</Notice> : null}

      {mode === 'inscription' ? (
        <>
          {emailField}
          <TextField
            label={`Mot de passe (${MIN_PASSWORD_LENGTH} caractères minimum)`}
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
          <Checkbox
            checked={accepted}
            onChange={setAccepted}
            label="J'ai 15 ans ou plus, ou l'accord d'un parent"
          >
            <TextLink
              muted
              label="Ce qui est enregistré (confidentialité)"
              onPress={() => router.push('/confidentialite')}
            />
          </Checkbox>
          {message ? <Notice kind={message.kind}>{message.text}</Notice> : null}
          <PrimaryButton label="Créer mon compte" onPress={submitSignUp} disabled={busy} />
          <TextLink label="J'ai déjà un compte" onPress={() => switchTo('connexion')} />
        </>
      ) : null}

      {mode === 'connexion' ? (
        <>
          {emailField}
          <TextField
            label="Mot de passe"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
          />
          {message ? <Notice kind={message.kind}>{message.text}</Notice> : null}
          <PrimaryButton label="Se connecter" onPress={submitSignIn} disabled={busy} />
          <TextLink label="Mot de passe oublié ?" onPress={() => switchTo('oubli')} />
          <TextLink label="Créer un compte" onPress={() => switchTo('inscription')} />
        </>
      ) : null}

      {mode === 'oubli' ? (
        <>
          {emailField}
          {message ? <Notice kind={message.kind}>{message.text}</Notice> : null}
          <PrimaryButton label="Recevoir un lien" onPress={submitReset} disabled={busy} />
          <TextLink label="Revenir à la connexion" onPress={() => switchTo('connexion')} />
        </>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(() => ({
  form: { gap: spacing.md },
}));
