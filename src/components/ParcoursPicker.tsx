import { Pressable, Text, View } from 'react-native';

import { FILIERES, MATIERES, type Parcours } from '../lib/onboarding';
import { createStyles, minTouch, radius, spacing, text } from '../theme';

type Option = { value: string; label: string; available: boolean };

type Props = {
  value: Parcours;
  onChange: (parcours: Parcours) => void;
};

/** Choose a filière, then a matière. What is not open yet is shown, marked "bientôt". */
export function ParcoursPicker({ value, onChange }: Props) {
  return (
    <>
      <Group
        title="Filière"
        options={FILIERES}
        selected={value.filiere}
        onSelect={(filiere) => onChange({ ...value, filiere: filiere as Parcours['filiere'] })}
      />
      <Group
        title="Matière"
        options={MATIERES}
        selected={value.matiere}
        onSelect={(matiere) => onChange({ ...value, matiere: matiere as Parcours['matiere'] })}
      />
    </>
  );
}

function Group({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: readonly Option[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  const styles = useStyles();
  return (
    <View style={styles.group}>
      <Text style={styles.title}>{title}</Text>
      <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map((option) => {
          const checked = option.value === selected;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.available ? option.label : `${option.label}, bientôt`}
              accessibilityState={{ checked, disabled: !option.available }}
              disabled={!option.available}
              onPress={() => onSelect(option.value)}
              style={[
                styles.option,
                checked && styles.optionChecked,
                !option.available && styles.optionSoon,
              ]}
            >
              <Text
                style={[
                  styles.label,
                  checked && styles.labelChecked,
                  !option.available && styles.labelSoon,
                ]}
              >
                {option.label}
              </Text>
              {option.available ? null : <Text style={styles.soon}>bientôt</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  group: { gap: spacing.sm },
  title: { ...text.captionStrong, fontSize: 15, color: colors.muted },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: minTouch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  optionChecked: { borderColor: colors.accent, backgroundColor: colors.accent },
  optionSoon: { borderStyle: 'dashed', borderColor: colors.border, backgroundColor: 'transparent' },
  label: { ...text.bodyStrong, fontSize: 16, color: colors.text },
  labelChecked: { color: colors.onAccent },
  labelSoon: { ...text.body, fontSize: 16, color: colors.muted },
  soon: { ...text.caption, fontSize: 13, color: colors.muted },
}));
