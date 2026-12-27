import { formatPercent } from '@/shared/utils/format';
import type { AssignmentMark } from '@/features/assignments/types/assignment.types';

/**
 * The mark at the end of a row, in the teacher's list and in the student's.
 *
 * One component for both, so that the two sides of one piece of homework
 * cannot start reading its mark differently. A mock is read the exam's way:
 * the 100–200 score, or the test points when the threshold was not reached.
 */
export function Mark({ mark }: { mark: AssignmentMark }): React.JSX.Element {
  const isMock = mark.maxTestPoints !== null;
  const passed = mark.scaledScore !== null;

  const value = isMock ? (mark.scaledScore ?? mark.testPoints) : mark.correctAnswers;
  const outOf = isMock ? (passed ? null : mark.maxTestPoints) : mark.totalQuestions;
  const note = !isMock
    ? formatPercent(mark.accuracy)
    : passed
      ? `${mark.testPoints} з ${mark.maxTestPoints} балів`
      : 'поріг не подолано';

  return (
    <>
      <p className="text-text-primary font-display text-xl lining-nums">
        {value}
        {outOf !== null && <span className="text-text-muted text-sm font-normal">/{outOf}</span>}
      </p>
      <p className="text-text-muted mt-1 text-xs">{note}</p>
    </>
  );
}
