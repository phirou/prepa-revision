import { useCallback, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';

import { attributionOf, formatDate, isVerified, reportKey, type LibraryItem } from '../lib/library';
import { createStyles, spacing, text } from '../theme';
import { DraftBadge } from './LibraryCard';
import { ReportSheet } from './ReportSheet';
import { TextLink } from './TextLink';
import { Toast } from './Toast';

/** "Vérifié par Léo, le 20 décembre 2026", or null for a draft. */
export function verifiedLine(item: LibraryItem): string | null {
  if (!isVerified(item) || !item.verifiedBy || !item.verifiedAt) return null;
  return `Vérifié par ${item.verifiedBy}, le ${formatDate(item.verifiedAt)}`;
}

/**
 * "Signaler une erreur" on a library item: the same sheet as on a question, with
 * question_id = "library:<slug>". Render `overlays` once, outside any scroll view.
 */
export function useItemReport(item: LibraryItem | undefined): {
  open: () => void;
  overlays: ReactNode;
} {
  const [reporting, setReporting] = useState(false);
  const [thanked, setThanked] = useState(false);
  const hideThanks = useCallback(() => setThanked(false), []);
  const overlays = item ? (
    <>
      {thanked ? <Toast message="Merci, c'est noté." onHide={hideThanks} /> : null}
      <ReportSheet
        visible={reporting}
        questionId={reportKey(item)}
        onClose={() => setReporting(false)}
        onSent={() => {
          setReporting(false);
          setThanked(true);
        }}
      />
    </>
  ) : null;
  return { open: () => setReporting(true), overlays };
}

type Props = { item: LibraryItem; onReport: () => void };

/** Who checked it and when, where it comes from, and a way to report a mistake. */
export function ItemFooter({ item, onReport }: Props) {
  const styles = useStyles();
  const verified = verifiedLine(item);
  const attribution = attributionOf(item);
  return (
    <View style={styles.footer}>
      {verified ? (
        <Text style={styles.verified}>✓ {verified}</Text>
      ) : (
        <View style={styles.draftRow}>
          <DraftBadge />
          <Text style={styles.line}>Pas encore vérifié : visible en développement seulement.</Text>
        </View>
      )}
      <Text style={styles.line}>{attribution ?? `Source : ${item.source}`}</Text>
      <View style={styles.report}>
        <TextLink muted label="Signaler une erreur" onPress={onReport} />
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  footer: { gap: spacing.xs },
  verified: { ...text.captionStrong, color: colors.success },
  draftRow: { gap: spacing.xs },
  line: { ...text.caption, color: colors.muted },
  report: { alignSelf: 'flex-start' },
}));
