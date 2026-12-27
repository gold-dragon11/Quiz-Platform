import { ScoredAttempt } from '@prisma/client';

/** What deciding between runs needs; oldest run first. */
export interface ScorableRun {
  accuracy: number;
  paperScore: { testPoints: number } | null;
}

/**
 * Which run counts. A teacher who allowed three attempts and chose FIRST
 * meant it — the later runs stay visible in the attempt count, but they do
 * not become the mark. The teacher's review and the student's own page both
 * ask here, so the two can never show different marks.
 */
export function pickScoredRun<Run extends ScorableRun>(
  runs: Run[],
  rule: ScoredAttempt,
): Run | null {
  if (runs.length === 0) {
    return null;
  }
  switch (rule) {
    case ScoredAttempt.FIRST:
      return runs[0];
    case ScoredAttempt.LAST:
      return runs[runs.length - 1];
    case ScoredAttempt.BEST:
      // A mock is marked in test points, which is what the table reads; a
      // run that answered more questions right is not always the better
      // paper once partial credit counts.
      return runs.reduce((best, run) =>
        (run.paperScore?.testPoints ?? run.accuracy) >
        (best.paperScore?.testPoints ?? best.accuracy)
          ? run
          : best,
      );
  }
}
