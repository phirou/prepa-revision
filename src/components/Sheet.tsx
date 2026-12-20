import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, Text, View } from 'react-native';
import { useReducedMotion } from '../lib/motion';
import { useInsets } from '../lib/useInsets';
import { createStyles, maxContentWidth, radius, spacing, text } from '../theme';

type Props = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};

/**
 * A panel that comes up from the bottom, within thumb reach. Tapping outside closes it.
 * Its content is mounted only while it is open, so each opening starts fresh.
 */
/** The dimmed area above the sheet only closes it: hidden from assistive tech on every platform. */
const OUTSIDE_HIDDEN = Platform.select({
  web: { 'aria-hidden': true },
  default: { importantForAccessibility: 'no' },
} as const);

export function Sheet({ visible, title, onClose, children }: Props) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const insets = useInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'slide'}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={styles.outside}
          onPress={onClose}
          accessible={false}
          {...OUTSIDE_HIDDEN}
        />
        {visible ? (
          <View style={[styles.sheet, { paddingBottom: spacing.lg + insets.bottom }]}>
            <View style={styles.handle} />
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {children}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = createStyles(({ colors, shadows }) => ({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  outside: { flex: 1 },
  sheet: {
    gap: spacing.md,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.background,
    boxShadow: shadows.floating,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
  },
  title: { ...text.heading, color: colors.text },
}));
