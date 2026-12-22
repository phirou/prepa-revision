import { Pressable } from 'react-native';

import { createStyles, radius, spacing, tapTarget, text } from '../theme';
import { MathText } from './MathText';

/**
 * idle: not answered yet.
 * correct: the right answer (shown once the question is answered).
 * wrong: the user's choice, and it was wrong.
 * locked: any other option once the question is answered.
 */
export type ChoiceState = 'idle' | 'correct' | 'wrong' | 'locked';

type Props = {
  label: string;
  /** `label` rendered at build time (formulas), when it is not plain text. */
  html?: string;
  state: ChoiceState;
  onPress?: () => void;
};

// The mark says right or wrong without relying on color alone.
const MARKS: Record<ChoiceState, string> = { idle: '', correct: '✓ ', wrong: '✗ ', locked: '' };

export function ChoiceButton({ label, html, state, onPress }: Props) {
  const styles = useStyles();
  const disabled = state !== 'idle';
  return (
    <Pressable
      accessibilityRole="button"
      // With formulas, the button is named by its content (the formulas carry their own MathML)
      // rather than by the LaTeX source.
      accessibilityLabel={html ? undefined : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[state], pressed && styles.pressed]}
    >
      <MathText
        text={label}
        html={html}
        prefix={MARKS[state]}
        style={[styles.label, styles[`${state}Label`]]}
      />
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) => ({
  button: {
    minHeight: tapTarget,
    justifyContent: 'center',
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    backgroundColor: colors.surface,
  },
  idle: { borderColor: colors.borderStrong },
  correct: { borderColor: colors.success, backgroundColor: colors.successSoft },
  wrong: { borderColor: colors.danger, backgroundColor: colors.dangerSoft },
  locked: { borderColor: colors.border },
  pressed: { backgroundColor: colors.accentSoft, borderColor: colors.accent },
  label: { ...text.body, fontSize: 18, lineHeight: 26, color: colors.text },
  idleLabel: {},
  correctLabel: { ...text.bodyStrong, fontSize: 18, lineHeight: 26 },
  wrongLabel: {},
  lockedLabel: { color: colors.muted },
}));
