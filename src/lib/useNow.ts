import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * The current time, refreshed each time the app comes back to the foreground. Without the
 * refresh, an app left open overnight would keep counting yesterday's due questions.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') setNow(new Date());
    });
    return () => subscription.remove();
  }, []);

  return now;
}
