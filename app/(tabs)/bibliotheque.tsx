import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { ChoiceChips } from '../../src/components/ChoiceChips';
import { EmptyState } from '../../src/components/EmptyState';
import { LibraryCard } from '../../src/components/LibraryCard';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { MATIERES } from '../../src/lib/catalog';
import { chaptersWithItems, libraryItems, type LibraryItem } from '../../src/lib/library';
import { useOnboarding } from '../../src/lib/onboarding';
import { useInsets } from '../../src/lib/useInsets';
import { createStyles, maxContentWidth, spacing, text } from '../../src/theme';

const ALL = 'tous';

/**
 * Bibliothèque: the fiches and animations, by matière then by chapter. The filters sit at the
 * bottom, above the tab bar, where the thumb already is.
 */
export default function LibraryScreen() {
  const styles = useStyles();
  const insets = useInsets();
  const items = libraryItems();
  const allChapters = chaptersWithItems(items);
  const { parcours } = useOnboarding();
  const [matiereChoice, setMatiereChoice] = useState<string | null>(null);
  const [filter, setFilter] = useState<string>(ALL);

  // Only the matières that have something to read. Opens on the first one the user revises.
  const matieres = MATIERES.filter((entry) =>
    allChapters.some((chapter) => chapter.matiere === entry.id),
  );
  const matiere =
    matieres.find((entry) => entry.id === matiereChoice) ??
    matieres.find((entry) => parcours.matieres.includes(entry.id)) ??
    matieres[0];
  const chapters = allChapters.filter((chapter) => chapter.matiere === matiere?.id);

  // A filter left on a chapter of another matière, or with no item left, falls back to everything.
  const selected = chapters.some((chapter) => chapter.id === filter) ? filter : ALL;
  const groups = chapters
    .filter((chapter) => selected === ALL || chapter.id === selected)
    .map((chapter) => ({
      chapter,
      items: items.filter((item: LibraryItem) => item.chapter === chapter.id),
    }));

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          Bibliothèque
        </Text>

        {items.length === 0 ? (
          <EmptyState
            title="Fiches et animations : bientôt ici"
            body="Les fiches de cours et les animations apparaissent ici une fois relues et vérifiées. En attendant, une session t’attend."
          >
            <PrimaryButton
              label="Lancer une session"
              variant="secondary"
              onPress={() => router.push('/session')}
            />
          </EmptyState>
        ) : (
          groups.map(({ chapter, items: chapterItems }) => (
            <View key={chapter.id} style={styles.group}>
              {/* With one chapter selected, its name is already on the chip below. */}
              {selected === ALL ? (
                <Text style={styles.chapter} accessibilityRole="header">
                  {chapter.nom}
                </Text>
              ) : null}
              {chapterItems.map((item) => (
                <LibraryCard key={`${item.kind}:${item.slug}`} item={item} />
              ))}
            </View>
          ))
        )}
      </ScrollView>

      {matieres.length > 1 || chapters.length > 1 ? (
        <View style={styles.filters}>
          {/* The matière first (when there is more than one), then its chapters. */}
          {matieres.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersRow}
            >
              <ChoiceChips
                label="Matière"
                options={matieres.map((entry) => ({ value: entry.id, label: entry.label }))}
                value={matiere?.id ?? null}
                onChange={(next) => {
                  setMatiereChoice(next);
                  // Another matière: its chapters, all of them to start with.
                  setFilter(ALL);
                }}
              />
            </ScrollView>
          ) : null}
          {chapters.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtersRow}
            >
              <ChoiceChips
                label="Chapitre"
                options={[
                  { value: ALL, label: 'Tous' },
                  ...chapters.map((chapter) => ({ value: chapter.id, label: chapter.nom })),
                ]}
                value={selected}
                onChange={setFilter}
              />
            </ScrollView>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, backgroundColor: colors.background },
  content: {
    gap: spacing.lg,
    padding: spacing.md,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  title: { ...text.title, color: colors.text },
  group: { gap: spacing.sm + 2 },
  chapter: { ...text.heading, color: colors.text },
  filters: {
    paddingVertical: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  filtersRow: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
  },
}));
