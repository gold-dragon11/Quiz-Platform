import { endOfSession, workedSeconds } from './session-duration';

const at = (time: string): Date => new Date(`2026-12-27T${time}:00Z`);
const DAY = 24 * 60 * 60 * 1000;

describe('endOfSession', () => {
  it('is the moment the clock ran out, however late the session is closed', () => {
    const session = { timerEnabled: true, expiresAt: at('11:00') };
    expect(endOfSession(session, at('15:34'))).toEqual(at('11:00'));
    expect(endOfSession(session, at('10:20'))).toEqual(at('10:20'));
  });

  it('is now when there is no clock', () => {
    expect(
      endOfSession({ timerEnabled: false, expiresAt: null }, at('15:34')),
    ).toEqual(at('15:34'));
  });
});

describe('workedSeconds', () => {
  it('counts a sitting done in one go in full', () => {
    expect(
      workedSeconds({
        startedAt: at('10:00'),
        endedAt: at('10:09'),
        answeredAt: [at('10:06'), at('10:02')],
      }),
    ).toBe(9 * 60);
  });

  it('does not count a week with the tab open as a week of learning', () => {
    expect(
      workedSeconds({
        startedAt: at('10:00'),
        endedAt: new Date(at('10:00').getTime() + 7 * DAY),
        answeredAt: [at('10:03'), at('10:05')],
      }),
    ).toBe((3 + 2 + 10) * 60);
  });

  it('counts the whole span without answers to go by', () => {
    expect(
      workedSeconds({ startedAt: at('10:00'), endedAt: at('11:00') }),
    ).toBe(60 * 60);
  });

  it('is never negative', () => {
    expect(
      workedSeconds({
        startedAt: at('10:00'),
        endedAt: at('09:59'),
        answeredAt: [],
      }),
    ).toBe(0);
  });
});
