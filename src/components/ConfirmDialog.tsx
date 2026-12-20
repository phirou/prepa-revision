import { Modal, Text, View } from 'react-native';

import { useReducedMotion } from '../lib/motion';
import { createStyles, maxContentWidth, radius, spacing, text } from '../theme';
import { PrimaryButton } from './PrimaryButton';

type Props = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
};

/** "Are you sure?" for destructive actions. Works the same on web and native. */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: Props) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduced ? 'none' : 'fade'}
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityRole="alert">
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <PrimaryButton label={confirmLabel} variant="danger" onPress={onConfirm} />
          <PrimaryButton label="Annuler" variant="secondary" onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}

const useStyles = createStyles(({ colors, shadows }) => ({
  // At the bottom: the two buttons are under the thumb.
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: spacing.md,
    backgroundColor: colors.overlay,
  },
  card: {
    gap: spacing.md,
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    boxShadow: shadows.floating,
  },
  title: { ...text.heading, color: colors.text },
  message: { ...text.body, fontSize: 16, lineHeight: 23, color: colors.text },
}));
