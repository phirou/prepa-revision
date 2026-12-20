import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { initAuth } from '../src/lib/auth';
import { initReports } from '../src/lib/reports';
import { initSync } from '../src/lib/sync';
import { colors } from '../src/theme';

export default function RootLayout() {
  useEffect(() => {
    // Both do nothing without Supabase keys: the app then runs fully local.
    initSync();
    initAuth();
    // Sends the error reports left waiting on the device (kept there if there are no keys).
    initReports();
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
