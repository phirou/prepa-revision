import { useState } from 'react';
import { Text, View } from 'react-native';

import { deleteAccountAndClear, flushBeforeSignOut, signOutAndClear } from '../lib/account';
import { syncLabel, unsyncedWarning, useSyncStatus } from '../lib/sync';
import { createStyles, spacing, text } from '../theme';
import { Card } from './Card';
import { ConfirmDialog } from './ConfirmDialog';
import { Notice } from './Notice';
import { PrimaryButton } from './PrimaryButton';

type Props = { email: string | null };

/** Signed in: who is connected, the sync status, sign out, delete the account. */
export function AccountPanel({ email }: Props) {
  const styles = useStyles();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  /** Answers that a sign-out would lose; null while no sign-out is waiting for an answer. */
  const [unsynced, setUnsynced] = useState<number | null>(null);
  const sync = useSyncStatus();

  async function leave() {
    if (busy) return;
    setBusy(true);
    setError(null);
    // Last chance to upload. If some answers cannot go (offline), the user decides.
    const left = await flushBeforeSignOut();
    if (left > 0) setUnsynced(left);
    else await signOutAndClear();
    setBusy(false);
  }

  async function leaveAnyway() {
    setUnsynced(null);
    setBusy(true);
    await signOutAndClear();
    setBusy(false);
  }

  async function deleteForGood() {
    setConfirmingDelete(false);
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await deleteAccountAndClear();
    setBusy(false);
    if (!result.ok) setError(`La suppression n’a pas pu se faire. ${result.message}`);
  }

  return (
    <View style={styles.panel}>
      <Card>
        <Text style={styles.heading}>Connecté avec</Text>
        <Text style={styles.value}>{email ?? 'ton compte'}</Text>
        <Text style={[styles.heading, styles.second]}>Progression</Text>
        <Text style={styles.value} accessibilityLiveRegion="polite">
          {syncLabel(sync)}
        </Text>
      </Card>

      {error ? <Notice kind="error">{error}</Notice> : null}

      <PrimaryButton label="Se déconnecter" variant="secondary" onPress={leave} disabled={busy} />
      <Text style={styles.hint}>
        Se déconnecter efface la progression de cet appareil. Elle reste dans ton compte.
      </Text>

      <PrimaryButton
        label="Supprimer mon compte"
        variant="danger"
        onPress={() => setConfirmingDelete(true)}
        disabled={busy}
      />

      <ConfirmDialog
        visible={unsynced !== null}
        title="Se déconnecter ?"
        message={unsyncedWarning(unsynced ?? 0)}
        confirmLabel="Se déconnecter quand même"
        onConfirm={leaveAnyway}
        onCancel={() => setUnsynced(null)}
      />

      <ConfirmDialog
        visible={confirmingDelete}
        title="Supprimer mon compte ?"
        message="Ton compte et ta progression sont supprimés tout de suite, en ligne et sur cet appareil. C’est définitif."
        confirmLabel="Supprimer définitivement"
        onConfirm={deleteForGood}
        onCancel={() => setConfirmingDelete(false)}
      />
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  panel: { gap: spacing.md },
  heading: { ...text.captionStrong, color: colors.muted },
  second: { marginTop: spacing.sm },
  value: { ...text.body, color: colors.text },
  hint: { ...text.caption, color: colors.muted },
}));
