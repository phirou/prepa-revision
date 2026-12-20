import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';

import { EmptyState } from '../../src/components/EmptyState';
import { FicheBody } from '../../src/components/FicheBody';
import { ItemFooter, useItemReport } from '../../src/components/ItemFooter';
import { DraftBadge } from '../../src/components/LibraryCard';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { goBackOrHome, Screen } from '../../src/components/Screen';
import { TextLink } from '../../src/components/TextLink';
import { chapterName, findItem, isVerified, libraryItems } from '../../src/lib/library';
import { useInsets } from '../../src/lib/useInsets';
import { createStyles, maxContentWidth, spacing, text } from '../../src/theme';

/** Static web export: one page per fiche this build may show (verified ones in production). */
export async function generateStaticParams(): Promise<Record<string, string>[]> {
  return libraryItems()
    .filter((item) => item.kind === 'fiche')
    .map((item) => ({ slug: item.slug }));
}

/** A fiche, read like a page of the notebook: the ink margin on the left. */
export default function FicheScreen() {
  const styles = useStyles();
  const insets = useInsets();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const item = findItem('fiche', String(slug));
  const report = useItemReport(item);

  if (!item || item.kind !== 'fiche') {
    return (
      <Screen title="Fiche introuvable">
        <EmptyState
          title="Cette fiche n’est pas disponible"
          body="Elle a peut-être été retirée ou renommée. Les autres fiches sont dans la Bibliothèque."
        >
          <PrimaryButton
            label="Aller à la Bibliothèque"
            variant="secondary"
            onPress={() => router.replace('/bibliotheque')}
          />
        </EmptyState>
      </Screen>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: spacing.xl + insets.bottom }]}
      >
        <View style={styles.back}>
          <TextLink label="‹ Retour" onPress={goBackOrHome} />
        </View>
        <Text style={styles.chapter}>{chapterName(item.chapter)}</Text>
        <Text style={styles.title} accessibilityRole="header">
          {item.title}
        </Text>
        {isVerified(item) ? null : <DraftBadge />}
        <View style={styles.page}>
          <FicheBody html={item.html} />
        </View>
        <ItemFooter item={item} onReport={report.open} />
      </ScrollView>
      {report.overlays}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    gap: spacing.sm,
    padding: spacing.md,
    paddingTop: spacing.lg,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  back: { alignSelf: 'flex-start', marginTop: -spacing.md },
  chapter: { ...text.captionStrong, color: colors.accent },
  title: { ...text.title, color: colors.text },
  // The margin rule of a school notebook, in ink.
  page: {
    minWidth: 0,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    paddingLeft: spacing.md,
    borderLeftWidth: 2,
    borderLeftColor: colors.accent,
  },
}));
