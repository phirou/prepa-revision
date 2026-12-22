import { useMemo } from 'react';

import { bankFor, type CourseBank } from './bank';
import { useOnboarding } from './onboarding';

export type LiveBank = CourseBank & {
  /** False until the user's course has been read from the device. */
  loaded: boolean;
};

/**
 * The questions and chapters the user revises: those of their filière and matières. The screens
 * read the bank through this hook only.
 */
export function useBank(): LiveBank {
  const { parcours, loaded } = useOnboarding();
  return useMemo(() => ({ ...bankFor(parcours), loaded }), [parcours, loaded]);
}
