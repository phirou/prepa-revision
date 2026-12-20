import { Pressable, Text } from 'react-native';

import { createStyles, ledge, radius, spacing, tapTarget, text } from '../theme';

type Props = {
  label: string;
  onPress?: () => void;
  /** "danger" is for destructive actions (delete account). */
  variant?: 'primary' | 'secondary' | 'danger';
  /** "hero": the one big action of a screen (Réviser on the home). */
  size?: 'regular' | 'hero';
  disabled?: boolean;
};

/**
 * The button of the app. It stands on a darker edge and sinks when pressed: the one playful
 * shape of the interface. The change is instant, so there is nothing to disable for
 * "reduce motion".
 */
export function PrimaryButton({
  label,
  onPress,
  variant = 'primary',
  size = 'regular',
  disabled = false,
}: Props) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[variant],
        size === 'hero' && styles.hero,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, styles[`${variant}Label`], size === 'hero' && styles.heroLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) => ({
  button: {
    minHeight: tapTarget,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 2,
    borderBottomWidth: 2 + ledge,
  },
  primary: {
    backgroundColor: colors.accent,
    borderColor: colors.accent,
    borderBottomColor: colors.accentLedge,
  },
  secondary: {
    backgroundColor: colors.surface,
    borderColor: colors.borderStrong,
  },
  danger: {
    backgroundColor: colors.surface,
    borderColor: colors.danger,
  },
  hero: {
    minHeight: 72,
    borderRadius: radius.lg,
  },
  disabled: { opacity: 0.45 },
  // The button sinks onto its edge. The margin keeps the things around it from moving.
  pressed: { borderBottomWidth: 2, marginTop: ledge },
  label: { ...text.label, textAlign: 'center' },
  primaryLabel: { color: colors.onAccent },
  secondaryLabel: { color: colors.accent },
  dangerLabel: { color: colors.danger },
  heroLabel: { fontSize: 24, lineHeight: 30 },
}));
