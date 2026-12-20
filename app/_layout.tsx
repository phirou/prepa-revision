import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { initAuth } from '../src/lib/auth';
import { initSync } from '../src/lib/sync';
import { colors } from '../src/theme';

export default function RootLayout() {
  useEffect(() => {
    // Both do nothing without Supabase keys: the app then runs fully local.
    initSync();
    initAuth();
  }, []);

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
      />
    </>
  );
}
