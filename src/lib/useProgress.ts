import { useMemo } from 'react';

import { useActivity } from './activityStore';
import { computeProgress, type Progress } from './progress';
import { useReviews } from './reviewStore';
import { useBank } from './useBank';
import { useNow } from './useNow';

/**
 * XP, level, streak, mastery and badges, live, for the screens. `loaded` is false until the
 * saved progress has been read from the device, so a wrong "0" never flashes.
 */
export function useProgress(): Progress & { loaded: boolean } {
  const activity = useActivity();
  const reviews = useReviews();
  const bank = useBank();
  const now = useNow();
  const progress = useMemo(
    () =>
      computeProgress({
        log: activity.log,
        states: reviews.states,
        // Mastery is counted on the questions the app serves: a saved review of a question that
        // no longer exists is kept on the device, but counts for nothing.
        chapters: bank.chapters,
        questions: bank.questions,
        now,
      }),
    [activity.log, reviews.states, bank.chapters, bank.questions, now],
  );
  return { ...progress, loaded: activity.loaded && reviews.loaded && bank.loaded };
}
