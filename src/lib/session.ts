// In-memory revision session (no storage yet). Pure functions, so they are easy to test.

export type QuestionResult = 'juste' | 'a_revoir';

export type SessionSummary = {
  vues: number;
  justes: number;
  aRevoir: number;
};

/** Counts per-question results, keyed by question id. */
export function summarize(results: Record<string, QuestionResult>): SessionSummary {
  const values = Object.values(results);
  const justes = values.filter((r) => r === 'juste').length;
  return { vues: values.length, justes, aRevoir: values.length - justes };
}
