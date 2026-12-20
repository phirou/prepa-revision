import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing, tapTarget } from '../theme';

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** Extra content under the label (a link, for instance). Not part of the tap area. */
  children?: ReactNode;
};

export function Checkbox({ checked, onChange, label, children }: Props) {
  return (
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        style={styles.row}
      >
        <View style={[styles.box, checked && styles.boxChecked]}>
          {checked ? <Text style={styles.tick}>✓</Text> : null}
        </View>
        <Text style={styles.label}>{label}</Text>
      </Pressable>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs },
  row: { minHeight: tapTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  box: {
    width: 28,
    height: 28,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.muted,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { borderColor: colors.primary, backgroundColor: colors.primary },
  tick: { color: colors.onPrimary, fontSize: 18, fontWeight: '700', lineHeight: 22 },
  label: { flex: 1, color: colors.text, fontSize: 16, lineHeight: 22 },
});
