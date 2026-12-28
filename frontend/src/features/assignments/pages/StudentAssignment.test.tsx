import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { api, server } from '@/test/server';
import { renderScreen } from '@/test/render';
import { StudentAssignmentPage } from './StudentAssignmentPage';
import { StudentAssignmentsPage } from './StudentAssignmentsPage';

/** A sentence built around an interpolated date lives in several text nodes. */
const paragraphWith = (pattern: RegExp) => (_: string, element: Element | null) =>
  element?.tagName === 'P' && pattern.test(element.textContent ?? '');

/**
 * Homework a student can see but not start, or can start twice when one
 * attempt was allowed, is worse than no homework screen at all — the teacher
 * grades what the platform let through. These tests hold the three states
 * that decide the button: not open yet, attempts left, attempts spent. Once
 * the work is in, the page owes the student its mark and the way back to its
 * review, which used to be lost with the result screen.
 */

const assignment = (over: Partial<Record<string, unknown>> = {}) => ({
  id: 'a-1',
  title: 'Рівняння: самостійна',
  description: 'Лінійні та квадратні рівняння.',
  group: { id: 'g-1', name: '11-А · математика' },
  subject: { id: 'sub-1', name: 'Математика', slug: 'mathematics' },
  teacherName: 'Ірина Мельник',
  openAt: null,
  dueAt: '2026-10-01T20:00:00.000Z',
  questionCount: 10,
  mockExam: null,
  attemptsAllowed: 1,
  attemptsUsed: 0,
  scoredAttempt: 'FIRST',
  status: 'OPEN',
  late: false,
  result: null,
  ...over,
});

const mark = (over: Partial<Record<string, unknown>> = {}) => ({
  sessionId: 's-9',
  correctAnswers: 7,
  totalQuestions: 10,
  accuracy: 70,
  testPoints: null,
  maxTestPoints: null,
  scaledScore: null,
  ...over,
});

const openOne = () =>
  renderScreen(<StudentAssignmentPage />, {
    path: '/assignments/:assignmentId',
    route: '/assignments/a-1',
    also: [
      { path: '/quiz/:sessionId', element: <p>Робота почалася</p> },
      { path: '/quiz/:sessionId/result', element: <p>Розбір роботи</p> },
      { path: '/assignments', element: <p>Усі завдання</p> },
    ],
  });

describe('StudentAssignmentsPage', () => {
  it('says there is nothing to do rather than showing an empty list', async () => {
    server.use(http.get(api('/assignments'), () => HttpResponse.json([])));

    renderScreen(<StudentAssignmentsPage />, { path: '/assignments', route: '/assignments' });

    expect(await screen.findByText('Завдань немає')).toBeInTheDocument();
  });

  it('lists the homework a student has been given', async () => {
    server.use(http.get(api('/assignments'), () => HttpResponse.json([assignment()])));

    renderScreen(<StudentAssignmentsPage />, {
      path: '/assignments',
      route: '/assignments',
      also: [{ path: '/assignments/:assignmentId', element: <p>Одна робота</p> }],
    });

    expect(await screen.findByText('Рівняння: самостійна')).toBeInTheDocument();
    expect(screen.getByText('відкрито')).toBeInTheDocument();
  });

  it('ends a row that is in on its mark', async () => {
    server.use(
      http.get(api('/assignments'), () =>
        HttpResponse.json([
          assignment({ attemptsUsed: 1, status: 'SUBMITTED', late: true, result: mark() }),
          assignment({
            id: 'a-2',
            title: 'Пробний зошит',
            attemptsUsed: 1,
            status: 'SUBMITTED',
            result: mark({ testPoints: 21, maxTestPoints: 32, scaledScore: 155 }),
          }),
        ]),
      ),
    );

    renderScreen(<StudentAssignmentsPage />, { path: '/assignments', route: '/assignments' });

    const ordinary = await screen.findByRole('link', { name: /Рівняння: самостійна/ });
    expect(ordinary).toHaveTextContent('здано із запізненням');
    expect(ordinary).toHaveTextContent('7/1070%');
    const mock = screen.getByRole('link', { name: /Пробний зошит/ });
    expect(mock).toHaveTextContent('15521 з 32 балів');
  });
});

describe('StudentAssignmentPage', () => {
  it('starts the work and goes into the session', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () => HttpResponse.json(assignment())),
      http.post(api('/assignments/a-1/start'), () =>
        HttpResponse.json({ sessionId: 's-1', status: 'ACTIVE' }, { status: 201 }),
      ),
    );
    const { user } = openOne();

    await user.click(await screen.findByRole('button', { name: 'Почати роботу' }));

    expect(await screen.findByText('Робота почалася')).toBeInTheDocument();
  });

  it('keeps the work shut until it opens', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () =>
        HttpResponse.json(assignment({ status: 'SCHEDULED', openAt: '2030-01-01T08:00:00.000Z' })),
      ),
    );
    openOne();

    expect(await screen.findByText(paragraphWith(/Робота відкриється/))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Почати роботу' })).toBeDisabled();
  });

  it('opens the review of work that is in, and offers no second attempt when one was allowed', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () =>
        HttpResponse.json(assignment({ attemptsUsed: 1, status: 'SUBMITTED', result: mark() })),
      ),
    );
    const { user } = openOne();

    expect(await screen.findByText(paragraphWith(/Роботу здано/))).toBeInTheDocument();
    expect(screen.getByText('7/10')).toBeInTheDocument();
    expect(screen.getByText('70%')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Пройти ще раз' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Переглянути розбір' }));
    expect(await screen.findByText('Розбір роботи')).toBeInTheDocument();
  });

  it('says which attempt counts while there are attempts left', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () =>
        HttpResponse.json(
          assignment({
            attemptsAllowed: 3,
            attemptsUsed: 1,
            scoredAttempt: 'BEST',
            status: 'SUBMITTED',
            result: mark(),
          }),
        ),
      ),
    );
    openOne();

    expect(await screen.findByText(paragraphWith(/зараховується найкраща спроба/))).toBeInTheDocument();
    expect(screen.getByText('використано 1 з 3')).toBeInTheDocument();
    expect(screen.getByText('спроби лишилися')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Пройти ще раз' })).toBeEnabled();
  });

  it('agrees the word with the score of a mock: 151 бал, not 151 балів', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () =>
        HttpResponse.json(
          assignment({
            mockExam: { taskCount: 22, minutes: 60, subjectSlug: 'mathematics' },
            attemptsUsed: 1,
            status: 'SUBMITTED',
            result: mark({ testPoints: 19, maxTestPoints: 32, scaledScore: 151 }),
          }),
        ),
      ),
    );
    openOne();

    expect(await screen.findByText('151')).toBeInTheDocument();
    expect(screen.getByText('бал за шкалою від 100 до 200')).toBeInTheDocument();
  });

  it('gives a mock below the threshold its test points, not a score', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () =>
        HttpResponse.json(
          assignment({
            mockExam: { taskCount: 22, minutes: 180, subjectSlug: 'mathematics' },
            attemptsUsed: 1,
            status: 'SUBMITTED',
            result: mark({ testPoints: 3, maxTestPoints: 32 }),
          }),
        ),
      ),
    );
    openOne();

    expect(await screen.findByText('3/32')).toBeInTheDocument();
    expect(screen.getByText('поріг не подолано')).toBeInTheDocument();
    // The clock is explained to someone about to start, not to someone done.
    expect(screen.queryByText(/годинник на 180 хвилин/)).not.toBeInTheDocument();
  });

  it('accepts late work and says it will be marked as late', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () =>
        HttpResponse.json(assignment({ status: 'OVERDUE', dueAt: '2020-01-01T20:00:00.000Z' })),
      ),
    );
    openOne();

    expect(await screen.findByText(paragraphWith(/позначена як пізня/))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Почати роботу' })).toBeEnabled();
  });

  it('shows a mock paper as a paper on a clock', async () => {
    server.use(
      http.get(api('/assignments/a-1'), () =>
        HttpResponse.json(
          assignment({ mockExam: { taskCount: 22, minutes: 180, subjectSlug: 'mathematics' } }),
        ),
      ),
    );
    openOne();

    expect(await screen.findByText(/годинник на 180 хвилин/)).toBeInTheDocument();
    expect(screen.getByText(/пробний НМТ, 180 хв на весь зошит/)).toBeInTheDocument();
  });

  it('says so when the work belongs to somebody else', async () => {
    server.use(http.get(api('/assignments/a-1'), () => HttpResponse.json({}, { status: 404 })));
    openOne();

    expect(await screen.findByText('Завдання не знайдено')).toBeInTheDocument();
  });
});
