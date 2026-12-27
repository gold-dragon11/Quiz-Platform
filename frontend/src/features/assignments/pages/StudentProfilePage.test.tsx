import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { api, server } from '@/test/server';
import { renderScreen } from '@/test/render';
import { StudentProfilePage } from './StudentProfilePage';

/**
 * The API hides a learner's own practice for two reasons and marks both
 * `visible: false`: they switched sharing off, or they left the group. The
 * tutor must be told which. A learner who keeps practice private was once
 * reported as «уже не в групі».
 */
const open = (shared: boolean, leftAt: string | null) => {
  server.use(
    http.get(api('/teacher/groups/g-1/students/s-1'), () =>
      HttpResponse.json({
        student: {
          id: 's-1',
          displayName: 'Олена Коваленко',
          username: 'olena',
          joinedAt: '2026-11-01T10:00:00.000Z',
          leftAt,
        },
        assignmentsIssued: 0,
        assignmentsSubmitted: 0,
        assignmentsLate: 0,
        overallAccuracy: null,
        weakestTopics: [],
        selfStudy: {
          shared,
          visible: false,
          sessions: null,
          questionsAnswered: null,
          accuracy: null,
          lastActivityAt: null,
          topics: [],
        },
      }),
    ),
  );
  renderScreen(<StudentProfilePage />, {
    path: '/teacher/groups/:groupId/students/:studentId',
    route: '/teacher/groups/g-1/students/s-1',
  });
};

describe('StudentProfilePage — own practice that is not shown', () => {
  it('says the learner switched it off, not that they left', async () => {
    open(false, null);

    expect(await screen.findByText(/Учень вимкнув показ власної практики/)).toBeInTheDocument();
    expect(screen.queryByText(/уже не в групі/)).not.toBeInTheDocument();
  });

  it('says the learner is no longer in the group once they have left', async () => {
    open(true, '2026-12-01T10:00:00.000Z');

    expect(await screen.findByText(/Учень уже не в групі/)).toBeInTheDocument();
  });
});
