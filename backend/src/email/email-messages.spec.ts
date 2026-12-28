import {
  assignmentDueSoonEmail,
  assignmentIssuedEmail,
  mistakesWaitingEmail,
  passwordResetEmail,
  questionsLabel,
  verificationEmail,
} from './email-messages';

const URL = 'https://learn-ls.com/x?token=abc&v=1';

const homework = {
  title: 'Рівняння: самостійна',
  subjectName: 'Математика',
  teacherName: 'Ірина Мельник',
  questionCount: 22,
  dueAt: new Date('2027-01-10T18:00:00.000Z'),
  url: URL,
};

const every = [
  verificationEmail(URL),
  passwordResetEmail(URL),
  assignmentIssuedEmail(homework),
  assignmentDueSoonEmail(homework),
  mistakesWaitingEmail({
    due: 3,
    reviewUrl: URL,
    unsubscribeUrl: `${URL}&off`,
  }),
];

describe('emails', () => {
  it('carry the link in both halves, escaped where it is markup', () => {
    for (const message of every) {
      expect(message.text).toContain(URL);
      expect(message.html).toContain(`href="${URL.replace('&', '&amp;')}"`);
    }
  });

  it('are written the way the app is: no dashes, one word for a question', () => {
    for (const { subject, html, text } of every) {
      expect(`${subject} ${html} ${text}`).not.toMatch(/ [—–·] |запитан/);
    }
  });

  it('agree the count with its noun', () => {
    expect([1, 3, 5, 11, 14, 21, 22, 111].map(questionsLabel)).toEqual([
      '1 питання',
      '3 питання',
      '5 питань',
      '11 питань',
      '14 питань',
      '21 питання',
      '22 питання',
      '111 питань',
    ]);
  });

  it('give the deadline in Kyiv time and name the tutor', () => {
    const { subject, text } = assignmentIssuedEmail(homework);
    expect(subject).toBe('Нове завдання: Рівняння: самостійна');
    expect(text).toContain('Математика, 22 питання. Здати до 10 січня');
    expect(text).toContain('20:00');
    expect(text).toContain('Репетитор: Ірина Мельник.');
    expect(
      assignmentIssuedEmail({ ...homework, teacherName: null }).text,
    ).not.toContain('Репетитор');
  });

  it('do not let a title written by a teacher become markup', () => {
    const { html } = assignmentIssuedEmail({
      ...homework,
      title: '<img src=x onerror="alert(1)">',
    });
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img src=x');
  });

  it('offer the way out of the mistakes email', () => {
    const { text, html } = every[4];
    expect(text).toContain(`Вимкнути ці листи: ${URL}&off`);
    expect(html).toContain('Вимкнути ці листи</a>');
  });
});
