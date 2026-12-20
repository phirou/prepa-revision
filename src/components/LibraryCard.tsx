import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { isVerified, type LibraryItem } from '../lib/library';
import { createStyles, minTouch, radius, spacing, text, useTheme } from '../theme';
import { Icon } from './Icon';

const KIND_LABEL = { fiche: 'Fiche', animation: 'Animation' } as const;

/** Where an item opens. */
export function itemHref(item: LibraryItem): string {
  return item.kind === 'fiche' ? `/fiche/${item.slug}` : `/animation/${item.slug}`;
}

/** "Vérifié par Léo", or nothing for a draft. */
export function verifiedByLabel(item: LibraryItem): string | null {
  return isVerified(item) ? `Vérifié par ${item.verifiedBy}` : null;
}

/** Not checked yet: shown in development only, never in production. Dashed, like all "not yet". */
export function DraftBadge() {
  const styles = useStyles();
  return (
    <View style={styles.draft}>
      <Text style={styles.draftLabel}>Brouillon</Text>
    </View>
  );
}

type Props = { item: LibraryItem };

/** One fiche or animation: the whole card is the tap target. */
export function LibraryCard({ item }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const verified = verifiedByLabel(item);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${KIND_LABEL[item.kind]} : ${item.title}`}
      accessibilityHint={verified ?? 'Brouillon, pas encore vérifié'}
      onPress={() => router.push(itemHref(item))}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.mark}>
        <Icon name={item.kind} color={colors.accent} size={26} />
      </View>
      <View style={styles.body}>
        <Text style={styles.kind}>{KIND_LABEL[item.kind]}</Text>
        <Text style={styles.title}>{item.title}</Text>
        {item.summary ? <Text style={styles.summary}>{item.summary}</Text> : null}
        {verified ? <Text style={styles.verified}>✓ {verified}</Text> : <DraftBadge />}
      </View>
    </Pressable>
  );
}

const useStyles = createStyles(({ colors }) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    minHeight: minTouch,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pressed: { backgroundColor: colors.accentSoft },
  // The type of the item, as a tab of ink in the margin.
  mark: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
  },
  body: { flex: 1, gap: spacing.xs },
  kind: { ...text.caption, color: colors.muted },
  title: { ...text.heading, fontSize: 19, lineHeight: 25, color: colors.text },
  summary: { ...text.body, fontSize: 16, lineHeight: 23, color: colors.muted },
  verified: { ...text.captionStrong, color: colors.success, marginTop: spacing.xs },
  draft: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
  },
  draftLabel: { ...text.captionStrong, color: colors.muted },
}));
