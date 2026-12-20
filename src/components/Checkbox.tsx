import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { createStyles, radius, spacing, tapTarget, text } from '../theme';

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  /** Extra content under the label (a link, for instance). Not part of the tap area. */
  children?: ReactNode;
};

export function Checkbox({ checked, onChange, label, children }: Props) {
  const styles = useStyles();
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

const useStyles = createStyles(({ colors }) => ({
  wrapper: { gap: spacing.xs },
  row: { minHeight: tapTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  box: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { borderColor: colors.accent, backgroundColor: colors.accent },
  tick: { ...text.bodyStrong, fontSize: 18, lineHeight: 22, color: colors.onAccent },
  label: { ...text.body, flex: 1, fontSize: 16, lineHeight: 23, color: colors.text },
}));
