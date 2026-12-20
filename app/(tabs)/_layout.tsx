import { Tabs } from 'expo-router';

import { TabBar } from '../../src/components/TabBar';
import { useTheme } from '../../src/theme';

/** The four main destinations, behind the bottom tab bar. */
export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Réviser' }} />
      <Tabs.Screen name="bibliotheque" options={{ title: 'Bibliothèque' }} />
      <Tabs.Screen name="progression" options={{ title: 'Progression' }} />
      <Tabs.Screen name="compte" options={{ title: 'Compte' }} />
    </Tabs>
  );
}
