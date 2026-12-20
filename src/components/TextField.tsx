import { useState } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

import { createStyles, radius, spacing, tapTarget, text, useTheme } from '../theme';

type Props = TextInputProps & { label: string };

/** A labelled text input. The label doubles as the accessibility label. */
export function TextField({ label, style, onFocus, onBlur, ...input }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        {...input}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[styles.input, focused && styles.focused, style]}
      />
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  field: { gap: spacing.xs },
  label: { ...text.captionStrong, fontSize: 15, color: colors.text },
  input: {
    ...text.body,
    minHeight: tapTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  focused: { borderColor: colors.accent },
}));
