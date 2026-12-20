// "Reduce motion" (device accessibility setting; prefers-reduced-motion on web).
// When it is on, nothing in the app animates: every animated component reads this first.
import { useEffect, useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

let reduced = false;
let watching = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === reduced) return;
  reduced = next;
  listeners.forEach((listener) => listener());
}

/** Starts following the setting. Called at app start, and by the hook (safe to repeat). */
export function watchReducedMotion() {
  if (watching) return;
  watching = true;
  AccessibilityInfo.isReduceMotionEnabled()
    .then(set)
    .catch(() => {
      // Unknown on this platform: keep the default.
    });
  AccessibilityInfo.addEventListener('reduceMotionChanged', set);
}

export function isMotionReduced(): boolean {
  return reduced;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** True when the user asked for less motion. Animate only when this is false. */
export function useReducedMotion(): boolean {
  useEffect(watchReducedMotion, []);
  return useSyncExternalStore(subscribe, isMotionReduced, () => false);
}

/** Sets the value directly. For tests. */
export function setReducedMotionForTests(next: boolean) {
  set(next);
}
