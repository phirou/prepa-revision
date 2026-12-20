import { useState } from 'react';
import { Text, TextInput } from 'react-native';

import {
  MAX_DESCRIPTION_LENGTH,
  REPORT_TYPES,
  submitReport,
  type ReportType,
} from '../lib/reports';
import { createStyles, radius, spacing, tapTarget, text, useTheme } from '../theme';
import { ChoiceChips } from './ChoiceChips';
import { Notice } from './Notice';
import { PrimaryButton } from './PrimaryButton';
import { Sheet } from './Sheet';

type Props = {
  visible: boolean;
  questionId: string;
  onClose: () => void;
  /** The report is saved (and sent as soon as possible). */
  onSent: () => void;
};

/** "Signaler une erreur": a small sheet at the bottom, within thumb reach. */
export function ReportSheet({ visible, questionId, onClose, onSent }: Props) {
  return (
    <Sheet visible={visible} title="Signaler une erreur" onClose={onClose}>
      <ReportForm questionId={questionId} onClose={onClose} onSent={onSent} />
    </Sheet>
  );
}

function ReportForm({ questionId, onClose, onSent }: Omit<Props, 'visible'>) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [type, setType] = useState<ReportType | null>(null);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await submitReport({ questionId, type, description });
    setBusy(false);
    if (result.ok) onSent();
    else setError(result.message);
  }

  return (
    <>
      <ChoiceChips
        label="Type de problème"
        options={REPORT_TYPES}
        value={type}
        onChange={setType}
      />

      <TextInput
        accessibilityLabel="Commentaire (optionnel)"
        placeholder="Décris le problème. N'écris pas d'infos personnelles."
        placeholderTextColor={colors.muted}
        value={description}
        onChangeText={setDescription}
        maxLength={MAX_DESCRIPTION_LENGTH}
        multiline
        style={styles.input}
      />
      <Text style={styles.counter}>
        {description.length} / {MAX_DESCRIPTION_LENGTH}
      </Text>

      {error ? <Notice kind="error">{error}</Notice> : null}

      <PrimaryButton label="Envoyer" onPress={send} disabled={type === null || busy} />
      <PrimaryButton label="Annuler" variant="secondary" onPress={onClose} />
    </>
  );
}

const useStyles = createStyles(({ colors }) => ({
  input: {
    ...text.body,
    fontSize: 16,
    minHeight: tapTarget * 2,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    color: colors.text,
    textAlignVertical: 'top',
  },
  counter: { ...text.caption, fontSize: 13, color: colors.muted, textAlign: 'right' },
}));
