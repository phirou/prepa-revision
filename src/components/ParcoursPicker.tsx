import { Pressable, Text, View } from 'react-native';

import { FILIERE_OPTIONS, MATIERE_OPTIONS, type Parcours } from '../lib/onboarding';
import { createStyles, minTouch, radius, spacing, text } from '../theme';

type Props = {
  value: Parcours;
  onChange: (parcours: Parcours) => void;
};

/**
 * Choose a filière (one), then the matières to revise (one or more). What is not open yet is
 * shown, marked "bientôt".
 */
export function ParcoursPicker({ value, onChange }: Props) {
  const styles = useStyles();

  function toggle(matiere: Parcours['matieres'][number]) {
    const chosen = value.matieres.includes(matiere)
      ? value.matieres.filter((other) => other !== matiere)
      : [...value.matieres, matiere];
    // At least one matière: the last one cannot be unticked.
    if (chosen.length === 0) return;
    // Kept in the order of the programme, whatever the order of the taps.
    onChange({
      ...value,
      matieres: MATIERE_OPTIONS.map((option) => option.value).filter((id) => chosen.includes(id)),
    });
  }

  return (
    <>
      <View style={styles.group}>
        <Text style={styles.title}>Filière</Text>
        <View style={styles.options} accessibilityRole="radiogroup" accessibilityLabel="Filière">
          {FILIERE_OPTIONS.map((option) => {
            const checked = option.value === value.filiere;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="radio"
                accessibilityLabel={option.available ? option.label : `${option.label}, bientôt`}
                accessibilityState={{ checked, disabled: !option.available }}
                disabled={!option.available}
                onPress={() => onChange({ ...value, filiere: option.value as Parcours['filiere'] })}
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
        <Text style={styles.hint}>En MP, tu révises aussi les chapitres de MPSI.</Text>
      </View>

      <View style={styles.group}>
        <Text style={styles.title}>Matières</Text>
        <View style={styles.options} accessibilityLabel="Matières">
          {MATIERE_OPTIONS.map((option) => {
            const checked = value.matieres.includes(option.value);
            const last = checked && value.matieres.length === 1;
            return (
              <Pressable
                key={option.value}
                accessibilityRole="checkbox"
                accessibilityLabel={option.label}
                accessibilityHint={last ? 'Il faut au moins une matière' : undefined}
                accessibilityState={{ checked }}
                onPress={() => toggle(option.value)}
                style={[styles.option, checked && styles.optionChecked]}
              >
                {/* Several can be ticked: the mark says so, not the color alone. */}
                <Text style={[styles.label, checked && styles.labelChecked]}>
                  {checked ? '✓ ' : ''}
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.hint}>Une ou plusieurs. Il en faut au moins une.</Text>
      </View>
    </>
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
  hint: { ...text.caption, color: colors.muted },
}));
