/**
 * A shuffled copy of a list (Fisher-Yates): every order is as likely as any other.
 * `random` gives a number in [0, 1), like Math.random; tests pass their own.
 */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
