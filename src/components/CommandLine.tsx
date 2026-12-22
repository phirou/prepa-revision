import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { createStyles, minTouch, radius, spacing, text } from '../theme';

type Clipboard = { writeText?: (value: string) => Promise<void> };

/** The browser's clipboard, when there is one (the web). */
function clipboard(): Clipboard | undefined {
  return (globalThis as { navigator?: { clipboard?: Clipboard } }).navigator?.clipboard;
}

export const MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, Menlo, Consolas, monospace',
});

type Props = { command: string };

/**
 * A terminal command to run as it is: selectable, with a "Copier" button where the device can
 * copy. Used by the review screen (development only).
 */
export function CommandLine({ command }: Props) {
  const styles = useStyles();
  const [copied, setCopied] = useState(false);
  const canCopy = typeof clipboard()?.writeText === 'function';

  const copy = () => {
    clipboard()
      ?.writeText?.(command)
      .then(() => setCopied(true))
      .catch(() => setCopied(false));
  };

  return (
    <View style={styles.box}>
      <Text style={styles.command} selectable>
        {command}
      </Text>
      {canCopy ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Copier : ${command}`}
          onPress={copy}
          hitSlop={8}
          style={({ pressed }) => [styles.copy, pressed && styles.pressed]}
        >
          <Text style={styles.copyLabel}>{copied ? 'Copié ✓' : 'Copier'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  // Dashed, like everything that is "not yet" in the app: the command is still to be run.
  box: {
    gap: spacing.xs,
    padding: spacing.sm,
    paddingLeft: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.background,
  },
  command: { fontFamily: MONO, fontSize: 14, lineHeight: 21, color: colors.text },
  copy: { alignSelf: 'flex-start', minHeight: minTouch, justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  copyLabel: { ...text.captionStrong, color: colors.accent },
}));
