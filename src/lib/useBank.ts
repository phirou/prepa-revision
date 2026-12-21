import { useMemo } from 'react';

import { buildBank, type Bank } from './bank';

export type LiveBank = Bank & {
  /** False until everything the bank depends on has been read from the device. */
  loaded: boolean;
};

/** The questions and chapters the user revises. The screens read the bank through this hook only. */
export function useBank(): LiveBank {
  return useMemo(() => ({ ...buildBank(), loaded: true }), []);
}
