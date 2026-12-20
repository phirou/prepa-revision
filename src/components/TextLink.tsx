import { Pressable, Text } from 'react-native';

import { createStyles, minTouch, text } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  /** Muted: for secondary navigation that must not compete with the main button. */
  muted?: boolean;
};

/** A text-only link, with a tap area tall enough for a thumb. */
export function TextLink({ label, onPress, muted = false }: Props) {
  const styles = useStyles();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
    >
      <Text style={[styles.label, muted && styles.muted]}>{label}</Text>
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) => ({
  link: { minHeight: minTouch, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  label: { ...text.bodyStrong, fontSize: 16, color: colors.accent, textAlign: 'center' },
  muted: { ...text.body, fontSize: 16, color: colors.muted, textDecorationLine: 'underline' },
}));
