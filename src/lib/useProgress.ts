import { useMemo } from 'react';

import { sampleChapters } from '../data/sampleChapters';
import { sampleQuestions } from '../data/sampleQuestions';
import { useActivity } from './activityStore';
import { computeProgress, type Progress } from './progress';
import { useReviews } from './reviewStore';
import { useNow } from './useNow';

/**
 * XP, level, streak, mastery and badges, live, for the screens. `loaded` is false until the
 * saved progress has been read from the device, so a wrong "0" never flashes.
 */
export function useProgress(): Progress & { loaded: boolean } {
  const activity = useActivity();
  const reviews = useReviews();
  const now = useNow();
  const progress = useMemo(
    () =>
      computeProgress({
        log: activity.log,
        states: reviews.states,
        // DEV placeholders until the validated bank exists (see src/data).
        chapters: sampleChapters,
        questions: sampleQuestions,
        now,
      }),
    [activity.log, reviews.states, now],
  );
  return { ...progress, loaded: activity.loaded && reviews.loaded };
}
