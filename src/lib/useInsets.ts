import { useContext } from 'react';
import { SafeAreaInsetsContext, type EdgeInsets } from 'react-native-safe-area-context';

const NONE: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

/** The safe-area insets (notch, home indicator), or zeros where nothing provides them. */
export function useInsets(): EdgeInsets {
  return useContext(SafeAreaInsetsContext) ?? NONE;
}
