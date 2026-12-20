import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  /** Muted: for secondary navigation that must not compete with the main button. */
  muted?: boolean;
};

/** A text-only link, with a tap area tall enough for a thumb. */
export function TextLink({ label, onPress, muted = false }: Props) {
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

const styles = StyleSheet.create({
  link: { minHeight: 44, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  label: { color: colors.primary, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  muted: { color: colors.muted, fontWeight: '400', textDecorationLine: 'underline' },
});
