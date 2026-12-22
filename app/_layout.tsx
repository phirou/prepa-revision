import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible/700Bold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { useFonts } from 'expo-font';
import { router, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { initAuth } from '../src/lib/auth';
import { hasRenderedQuestions } from '../src/lib/bank';
import { hasFiches } from '../src/lib/library';
import { loadMathFonts, loadMathStyles } from '../src/lib/mathFonts';
import { watchReducedMotion } from '../src/lib/motion';
import { shouldOpenOnboarding, useOnboarding } from '../src/lib/onboarding';
import { initReports } from '../src/lib/reports';
import { initSync } from '../src/lib/sync';
import { useScheme, useTheme } from '../src/theme';

export default function RootLayout() {
  // The keys are the family names of src/theme/tokens.ts (fontNames). Called at the top, not
  // in an effect: that is what lets the web export embed the fonts in the static pages.
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_700Bold,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
  });
  const { colors } = useTheme();
  const scheme = useScheme();
  const onboarding = useOnboarding();
  const pathname = usePathname();

  useEffect(() => {
    watchReducedMotion();
    // Both do nothing without Supabase keys: the app then runs fully local.
    initSync();
    initAuth();
    // Sends the error reports left waiting on the device (kept there if there are no keys).
    initReports();
    // Web: the maths fonts of the fiches and questions, fetched once the app is idle, so that a
    // formula met later without network is still drawn. Skipped when this build has no formula.
    if (Platform.OS === 'web' && (hasFiches() || hasRenderedQuestions())) {
      loadMathStyles();
      const idle = (globalThis as { requestIdleCallback?: (run: () => void) => number })
        .requestIdleCallback;
      if (idle) idle(loadMathFonts);
      else setTimeout(loadMathFonts, 2000);
    }
  }, []);

  // First launch: the welcome, once. Only from the home (see shouldOpenOnboarding).
  const openOnboarding = shouldOpenOnboarding(onboarding, pathname);
  useEffect(() => {
    if (openOnboarding) router.replace('/bienvenue');
  }, [openOnboarding]);

  // Native: wait for the fonts (a moment), rather than draw with the wrong ones. If they
  // cannot load, the app still opens, with the system font. Web: the pages are pre-rendered
  // and the browser swaps the font in by itself.
  if (Platform.OS !== 'web' && !fontsLoaded && !fontError) return null;

  return (
    <>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="session" />
        <Stack.Screen name="bienvenue" />
      </Stack>
    </>
  );
}
