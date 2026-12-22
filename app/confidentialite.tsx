import { router } from 'expo-router';
import { Text } from 'react-native';

import { Card } from '../src/components/Card';
import { PrimaryButton } from '../src/components/PrimaryButton';
import { Screen } from '../src/components/Screen';
import { isSupabaseConfigured } from '../src/lib/supabase';
import { createStyles, text } from '../src/theme';

// This page describes what the code really stores. Update it with every change to
// src/lib/reviewStore.ts, activityStore.ts, onboarding.ts, themeStore.ts, auth.ts, reports.ts,
// the library (scripts/content/lib.js: allowed hosts) or supabase/migrations. No legal boilerplate here.

function Section({ title, lines }: { title: string; lines: string[] }) {
  const styles = useStyles();
  return (
    <Card>
      <Text style={styles.heading} accessibilityRole="header">
        {title}
      </Text>
      {lines.map((line) => (
        <Text key={line} style={styles.line}>
          {line}
        </Text>
      ))}
    </Card>
  );
}

const PROGRESS =
  'Pour chaque question vue : son identifiant, ta boîte de révision (1 à 5), la date de la prochaine révision, ton dernier résultat, le nombre de fois où tu l’as vue et la date de ta dernière réponse.';
const ACTIVITY =
  'Pour chaque jour où tu révises : la date, le nombre de réponses et le nombre de bonnes réponses. Tes XP, ton niveau, ta série et tes badges sont calculés à partir de là, ils ne sont pas enregistrés.';
const DEVICE_ONLY =
  'Tes réglages (apparence claire ou sombre, filière et matières choisies, accueil déjà vu) restent sur cet appareil, avec ou sans compte.';

export default function PrivacyScreen() {
  return (
    <Screen title="Confidentialité">
      <Section
        title="Sans compte"
        lines={[
          'Ta progression est enregistrée sur cet appareil seulement. Elle n’est envoyée nulle part.',
          PROGRESS,
          ACTIVITY,
          DEVICE_ONLY,
        ]}
      />

      {isSupabaseConfigured ? (
        <Section
          title="Avec un compte (optionnel)"
          lines={[
            'Ton adresse e-mail.',
            'Ton mot de passe : il est géré par Supabase, qui n’en garde qu’une empreinte (hash). Personne ne peut le lire.',
            'Ta progression, question par question, et ton activité jour par jour : les mêmes informations que ci-dessus.',
          ]}
        />
      ) : (
        <Section
          title="Comptes"
          lines={['Les comptes ne sont pas activés dans cette version : rien n’est mis en ligne.']}
        />
      )}

      <Section
        title="Signalements d’erreur"
        lines={[
          'Quand tu signales une erreur : l’identifiant de la question, le type de problème, ton commentaire s’il y en a un, la date d’envoi et, si tu es connecté, l’identifiant de ton compte.',
          isSupabaseConfigured
            ? 'Ils servent à corriger les questions. N’y écris pas d’infos personnelles.'
            : 'Dans cette version, ils restent sur cet appareil et ne sont pas envoyés.',
        ]}
      />

      <Section
        title="Bibliothèque"
        lines={[
          'Les fiches sont incluses dans l’application : les lire n’envoie rien.',
          'Une animation peut charger des programmes depuis cdnjs.cloudflare.com ou cdn.jsdelivr.net. Comme pour tout site, ces services voient alors ton adresse IP. Rien d’autre ne leur est envoyé, et l’animation n’a pas accès à tes données dans l’application.',
        ]}
      />

      <Section
        title="Ce qui n’est pas collecté"
        lines={[
          'Pas de nom, pas d’âge. La case « 15 ans ou plus » n’est pas enregistrée. Ta filière et tes matières ne sont pas envoyées.',
          'Pas de publicité, pas de traceur, pas de mesure d’audience.',
        ]}
      />

      {isSupabaseConfigured ? (
        <>
          <Section
            title="Où sont les données"
            lines={[
              'Les comptes, la progression synchronisée et les signalements sont stockés chez Supabase, dans l’Union européenne (région Irlande).',
              'Sur cet appareil : ta progression, ton activité, tes réglages, les signalements pas encore envoyés et, si tu es connecté, ta session.',
            ]}
          />
          <Section
            title="Supprimer tes données"
            lines={[
              'Dans Compte, le bouton « Supprimer mon compte » efface tout de suite ton compte, ta progression et ton activité, chez Supabase et sur cet appareil.',
              'Les signalements déjà envoyés sont gardés pour corriger les questions, mais ne sont plus reliés à ton compte.',
              'Sans compte : efface les données de ce site dans ton navigateur, ou désinstalle l’application.',
            ]}
          />
          <PrimaryButton
            label="Aller à mon compte"
            variant="secondary"
            onPress={() => router.push('/compte')}
          />
        </>
      ) : (
        <Section
          title="Supprimer tes données"
          lines={[
            'Efface les données de ce site dans ton navigateur, ou désinstalle l’application.',
          ]}
        />
      )}
    </Screen>
  );
}

const useStyles = createStyles(({ colors }) => ({
  heading: { ...text.heading, fontSize: 19, lineHeight: 25, color: colors.text },
  line: { ...text.body, fontSize: 16, lineHeight: 24, color: colors.text },
}));
