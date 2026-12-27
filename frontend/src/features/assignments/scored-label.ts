import type { ScoredAttempt } from '@/features/assignments/types/assignment.types';

/** Which attempt the mark is taken from, said the same way to both sides. */
export const SCORED_LABEL: Record<ScoredAttempt, string> = {
  FIRST: 'зараховується перша спроба',
  LAST: 'зараховується остання спроба',
  BEST: 'зараховується найкраща спроба',
};
