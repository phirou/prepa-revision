import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { AnimationFrame } from '../../src/components/AnimationFrame';
import { EmptyState } from '../../src/components/EmptyState';
import { ItemFooter, useItemReport } from '../../src/components/ItemFooter';
import { PrimaryButton } from '../../src/components/PrimaryButton';
import { goBackOrHome, Screen } from '../../src/components/Screen';
import { animationUrl, chapterName, findItem, fitFrame, libraryItems } from '../../src/lib/library';
import { useInsets } from '../../src/lib/useInsets';
import { createStyles, maxContentWidth, spacing, text } from '../../src/theme';

/** Static web export: one page per animation this build may show (verified ones in production). */
export async function generateStaticParams(): Promise<Record<string, string>[]> {
  return libraryItems()
    .filter((item) => item.kind === 'animation')
    .map((item) => ({ slug: item.slug }));
}

/**
 * An animation, full screen: the frame takes all the room it can at its aspect ratio; "Retour"
 * is at the bottom, under the thumb.
 */
export default function AnimationScreen() {
  const styles = useStyles();
  const insets = useInsets();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const item = findItem('animation', String(slug));
  const report = useItemReport(item);
  const [space, setSpace] = useState<{ width: number; height: number } | null>(null);

  if (!item || item.kind !== 'animation') {
    return (
      <Screen title="Animation introuvable">
        <EmptyState
          title="Cette animation n’est pas disponible"
          body="Elle a peut-être été retirée ou renommée. Les autres animations sont dans la Bibliothèque."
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

  const frame = space ? fitFrame(space, item.aspect) : null;

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom },
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.chapter}>{chapterName(item.chapter)}</Text>
        <Text style={styles.title} accessibilityRole="header" numberOfLines={2}>
          {item.title}
        </Text>
      </View>

      <View
        style={styles.stage}
        onLayout={(event) => {
          const { width, height } = event.nativeEvent.layout;
          setSpace((previous) =>
            previous?.width === width && previous?.height === height ? previous : { width, height },
          );
        }}
      >
        {frame ? (
          <AnimationFrame
            url={animationUrl(item.slug)}
            title={item.title}
            width={frame.width}
            height={frame.height}
          />
        ) : null}
      </View>

      <View style={styles.footer}>
        <ItemFooter item={item} onReport={report.open} />
        <PrimaryButton label="Retour" variant="secondary" onPress={goBackOrHome} />
      </View>
      {report.overlays}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    gap: 2,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  chapter: { ...text.captionStrong, color: colors.accent },
  title: { ...text.heading, color: colors.text },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: spacing.sm,
  },
  footer: {
    gap: spacing.sm,
    padding: spacing.md,
    paddingTop: spacing.sm,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
}));
