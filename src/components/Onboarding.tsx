import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { completeOnboarding, DEFAULT_PARCOURS, type Parcours } from '../lib/onboarding';
import { createStyles, maxContentWidth, radius, spacing, text } from '../theme';
import { ParcoursPicker } from './ParcoursPicker';
import { PrimaryButton } from './PrimaryButton';
import { TextLink } from './TextLink';

const STEPS = 3;

type Props = {
  /** The welcome is over, finished or skipped: go to the home. */
  onDone: () => void;
};

/**
 * The welcome of a first launch: three short screens, "Passer" always within reach.
 * What is chosen here is saved on the device only (see src/lib/onboarding.ts).
 */
export function Onboarding({ onDone }: Props) {
  const styles = useStyles();
  const [step, setStep] = useState(1);
  const [parcours, setParcours] = useState<Parcours>(DEFAULT_PARCOURS);
  const [leaving, setLeaving] = useState(false);

  async function finish() {
    if (leaving) return;
    setLeaving(true);
    // Saved before leaving, so the home does not send the user straight back here.
    await completeOnboarding(parcours);
    onDone();
  }

  return (
    <View style={styles.container}>
      <View style={styles.top}>
        <View
          style={styles.dots}
          accessibilityRole="progressbar"
          accessibilityLabel={`Étape ${step} sur ${STEPS}`}
          accessibilityValue={{ min: 1, max: STEPS, now: step }}
        >
          {Array.from({ length: STEPS }, (_, index) => (
            <View key={index} style={[styles.dot, index < step && styles.dotDone]} />
          ))}
        </View>
        <TextLink label="Passer" onPress={() => void finish()} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {step === 1 ? (
          <>
            <Text style={styles.title} accessibilityRole="header">
              Révise pendant tes temps morts
            </Text>
            <Text style={styles.body}>
              Des sessions courtes, une question à la fois, d’une seule main : dans le métro, entre
              deux cours, avant une colle.
            </Text>
            <Text style={styles.body}>
              Des questions conformes au programme, relues avant d’être publiées.
            </Text>
            <Text style={styles.body}>
              Ce que tu rates revient vite. Ce que tu sais s’espace de plus en plus.
            </Text>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Text style={styles.title} accessibilityRole="header">
              Ta filière
            </Text>
            <Text style={styles.body}>
              On commence par les maths de MPSI. Les autres filières arrivent ensuite.
            </Text>
            <ParcoursPicker value={parcours} onChange={setParcours} />
            <Text style={styles.note}>
              Ce choix reste sur cet appareil. Tu peux le changer plus tard dans Compte.
            </Text>
          </>
        ) : null}

        {step === 3 ? (
          <>
            <Text style={styles.title} accessibilityRole="header">
              C’est prêt
            </Text>
            <Text style={styles.body}>Tu peux réviser tout de suite, sans rien créer.</Text>
            <Text style={styles.body}>
              Le compte est optionnel : il sert seulement à garder ta progression et à la retrouver
              sur un autre appareil.
            </Text>
          </>
        ) : null}
      </ScrollView>

      <View style={styles.actions}>
        {step < STEPS ? (
          <PrimaryButton label="Continuer" onPress={() => setStep(step + 1)} />
        ) : (
          <PrimaryButton label="Commencer" onPress={() => void finish()} disabled={leaving} />
        )}
        {step > 1 ? <TextLink muted label="Retour" onPress={() => setStep(step - 1)} /> : null}
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, width: '100%', maxWidth: maxContentWidth, alignSelf: 'center' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
  dots: { flexDirection: 'row', gap: spacing.sm },
  dot: { width: 28, height: 6, borderRadius: radius.pill, backgroundColor: colors.track },
  dotDone: { backgroundColor: colors.accent },
  content: { flexGrow: 1, justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
  title: { ...text.display, color: colors.text, marginBottom: spacing.sm },
  body: { ...text.body, fontSize: 18, lineHeight: 27, color: colors.text },
  note: { ...text.caption, color: colors.muted },
  actions: { gap: spacing.xs, padding: spacing.md },
}));
