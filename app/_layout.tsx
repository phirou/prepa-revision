import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { initAuth } from '../src/lib/auth';
import { colors } from '../src/theme';

export default function RootLayout() {
  useEffect(() => {
    // Does nothing without Supabase keys: the app then runs fully local.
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
