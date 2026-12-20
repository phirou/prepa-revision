import { Pressable, Text, View } from 'react-native';

import { createStyles, minTouch, radius, spacing, text } from '../theme';

type Option<T extends string> = { value: T; label: string };

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T | null;
  onChange: (value: T) => void;
  /** Read out as the name of the group. */
  label?: string;
  /** "segmented": the options share one row, for 2 or 3 short labels. */
  layout?: 'wrap' | 'segmented';
};

/** Pick one of a few options: a row of chips that behave as radio buttons. */
export function ChoiceChips<T extends string>({
  options,
  value,
  onChange,
  label,
  layout = 'wrap',
}: Props<T>) {
  const styles = useStyles();
  return (
    <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(option.value)}
            style={[
              styles.chip,
              layout === 'segmented' && styles.segment,
              selected && styles.chipSelected,
            ]}
          >
            <Text style={[styles.chipLabel, selected && styles.chipLabelSelected]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: minTouch,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  // Segments share the row by the width of their label, and wrap if the text is set very large.
  segment: { flexGrow: 1, paddingHorizontal: spacing.sm + 4 },
  chipSelected: { borderColor: colors.accent, backgroundColor: colors.accent },
  chipLabel: { ...text.bodyStrong, fontSize: 16, color: colors.text, textAlign: 'center' },
  chipLabelSelected: { color: colors.onAccent },
}));
