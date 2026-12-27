/**
 * A break longer than this between two answers is time away, not time spent.
 * Long enough for a hard problem, and for a reading text before its first
 * question.
 */
const LONGEST_THOUGHT_SECONDS = 10 * 60;

/** When a session ended: now, or when its clock ran out if that came first. */
export function endOfSession(
  session: { timerEnabled: boolean; expiresAt: Date | null },
  now: Date,
): Date {
  return session.timerEnabled && session.expiresAt && session.expiresAt < now
    ? session.expiresAt
    : now;
}

/**
 * How long the learner worked, in seconds.
 *
 * Not simply end minus start: a tab left open is not work. A ten-question test
 * closed a week after it was opened used to be a week of learning time.
 *
 * With `answeredAt` the time is added up from answer to answer, each step
 * capped, which is right where no clock runs. Without it the whole span counts:
 * a timed paper keeps its own clock, and a duel is decided by time, so a break
 * there must cost the player who takes it.
 */
export function workedSeconds(params: {
  startedAt: Date;
  endedAt: Date;
  answeredAt?: Date[];
}): number {
  const { startedAt, endedAt, answeredAt } = params;
  const start = startedAt.getTime();
  const end = Math.max(start, endedAt.getTime());
  if (!answeredAt) {
    return Math.floor((end - start) / 1000);
  }

  const moments = [
    start,
    ...answeredAt
      .map((at) => at.getTime())
      .filter((at) => at > start && at < end)
      .sort((a, b) => a - b),
    end,
  ];
  let total = 0;
  for (let i = 1; i < moments.length; i += 1) {
    total += Math.min(
      (moments[i] - moments[i - 1]) / 1000,
      LONGEST_THOUGHT_SECONDS,
    );
  }
  return Math.floor(total);
}
