import { Pressable, Text, View } from 'react-native';

import { useInsets } from '../lib/useInsets';
import { createStyles, maxContentWidth, radius, spacing, text, useTheme } from '../theme';
import { Icon, type IconName } from './Icon';

/** One icon per tab, by route name (the file name in app/(tabs)). */
const ICONS: Record<string, IconName> = {
  index: 'bolt',
  bibliotheque: 'book',
  progression: 'chart',
  compte: 'person',
};

/** What the tab bar needs from the navigator (a subset of Expo Router's BottomTabBarProps). */
type Props = {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string } }>;
  emitter: {
    emit: (event: { type: 'tabPress'; target: string; canPreventDefault: true }) => unknown;
  };
  navigateToTab: (routeKey: string) => void;
};

/**
 * The bottom tab bar: 4 destinations, each a full-height target under the thumb.
 * The selected tab is said three ways: ink color, a tinted pill behind the icon, bold label.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const insets = useInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
      <View style={styles.tabs} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const selected = index === state.index;
          const label = descriptors[route.key]?.options.title ?? route.name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => {
                // A screen may cancel the press (the navigator's own convention).
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                }) as { defaultPrevented?: boolean } | undefined;
                if (!selected && !event?.defaultPrevented) navigateToTab(route.key);
              }}
              style={styles.tab}
            >
              <View style={[styles.pill, selected && styles.pillSelected]}>
                <Icon
                  name={ICONS[route.name] ?? 'bolt'}
                  color={selected ? colors.accent : colors.muted}
                />
              </View>
              <Text
                style={[styles.label, selected && styles.labelSelected]}
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = createStyles(({ colors }) => ({
  bar: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabs: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: maxContentWidth,
    alignSelf: 'center',
  },
  tab: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: spacing.sm,
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 30,
    borderRadius: radius.pill,
  },
  pillSelected: { backgroundColor: colors.accentSoft },
  label: { ...text.caption, fontSize: 13, lineHeight: 17, color: colors.muted },
  labelSelected: { ...text.captionStrong, fontSize: 13, lineHeight: 17, color: colors.accent },
}));
