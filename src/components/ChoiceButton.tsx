import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, spacing, tapTarget } from '../theme';

/**
 * idle: not answered yet.
 * correct: the right answer (shown once the question is answered).
 * wrong: the user's choice, and it was wrong.
 * locked: any other option once the question is answered.
 */
export type ChoiceState = 'idle' | 'correct' | 'wrong' | 'locked';

type Props = {
  label: string;
  state: ChoiceState;
  onPress?: () => void;
};

const MARKS: Record<ChoiceState, string> = { idle: '', correct: '✓ ', wrong: '✗ ', locked: '' };

export function ChoiceButton({ label, state, onPress }: Props) {
  const disabled = state !== 'idle';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[state], pressed && styles.pressed]}
    >
      <Text style={[styles.label, state === 'locked' && styles.lockedLabel]}>
        {MARKS[state]}
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: tapTarget,
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    backgroundColor: colors.surface,
  },
  idle: { borderColor: colors.border },
  correct: { borderColor: colors.success, backgroundColor: colors.successSoft },
  wrong: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  locked: { borderColor: colors.border, opacity: 0.6 },
  pressed: { opacity: 0.7 },
  label: {
    color: colors.text,
    fontSize: 18,
  },
  lockedLabel: {
    color: colors.muted,
  },
});
