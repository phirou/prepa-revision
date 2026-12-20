import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import {
  MAX_DESCRIPTION_LENGTH,
  REPORT_TYPES,
  submitReport,
  type ReportType,
} from '../lib/reports';
import { colors, radius, spacing, tapTarget } from '../theme';
import { Notice } from './Notice';
import { PrimaryButton } from './PrimaryButton';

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
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Mounted only while open, so each opening starts from an empty form. */}
        {visible ? <ReportForm questionId={questionId} onClose={onClose} onSent={onSent} /> : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

function ReportForm({ questionId, onClose, onSent }: Omit<Props, 'visible'>) {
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
    <View style={styles.sheet}>
      <Text style={styles.title} accessibilityRole="header">
        Signaler une erreur
      </Text>

      <View style={styles.chips} accessibilityRole="radiogroup">
        {REPORT_TYPES.map((option) => {
          const selected = option.value === type;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ checked: selected }}
              onPress={() => setType(option.value)}
              style={[styles.chip, selected && styles.chipSelected]}
            >
              <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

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
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(20, 20, 43, 0.5)' },
  sheet: {
    gap: spacing.md,
    padding: spacing.lg,
    borderTopLeftRadius: radius.md,
    borderTopRightRadius: radius.md,
    backgroundColor: colors.background,
  },
  title: { color: colors.text, fontSize: 20, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { borderColor: colors.primary, backgroundColor: colors.primary },
  chipLabel: { color: colors.text, fontSize: 16, fontWeight: '600' },
  chipLabelSelected: { color: colors.onPrimary },
  input: {
    minHeight: tapTarget * 2,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: 16,
    textAlignVertical: 'top',
  },
  counter: { color: colors.muted, fontSize: 13, textAlign: 'right' },
});
