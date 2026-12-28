import {
  AssignmentEmailContext,
  MistakesEmailContext,
  mistakesLabel,
  waitVerb,
} from './email.service';

/** One email, ready for whichever provider sends it. */
export interface EmailMessage {
  subject: string;
  html: string;
  text: string;
}

/**
 * What each email says.
 *
 * Apart from the provider, so that the words can be tested without sending
 * anything. Every message is written twice, as HTML and as plain text: a mail
 * client picks one, and the text half is also what spam filters read.
 */

export function verificationEmail(verificationUrl: string): EmailMessage {
  return compose({
    subject: 'Підтвердьте пошту для L&S',
    paragraphs: [
      'Ви зареєструвалися в L&S. Підтвердьте цю адресу, і акаунт запрацює.',
    ],
    action: { label: 'Підтвердити пошту', url: verificationUrl },
    footnote: 'Якщо ви не реєструвалися, нічого робити не треба.',
  });
}

export function passwordResetEmail(resetUrl: string): EmailMessage {
  return compose({
    subject: 'Новий пароль для L&S',
    paragraphs: ['Хтось, імовірно ви, попросив змінити пароль до акаунта L&S.'],
    action: { label: 'Задати новий пароль', url: resetUrl },
    footnote: 'Якщо це були не ви, не відкривайте посилання: пароль лишиться.',
  });
}

export function assignmentIssuedEmail(
  assignment: AssignmentEmailContext,
): EmailMessage {
  return compose({
    subject: `Нове завдання: ${assignment.title}`,
    heading: assignment.title,
    paragraphs: [
      `${assignment.subjectName}, ${questionsLabel(assignment.questionCount)}. Здати до ${formatDeadline(assignment.dueAt)}.`,
      ...(assignment.teacherName
        ? [`Репетитор: ${assignment.teacherName}.`]
        : []),
    ],
    action: { label: 'Відкрити завдання', url: assignment.url },
    footnote: 'Листи про домашні завдання вимикаються в налаштуваннях L&S.',
  });
}

export function assignmentDueSoonEmail(
  assignment: AssignmentEmailContext,
): EmailMessage {
  return compose({
    subject: `Завтра дедлайн: ${assignment.title}`,
    heading: assignment.title,
    paragraphs: [
      `${assignment.subjectName}, ${questionsLabel(assignment.questionCount)}. Здати до ${formatDeadline(assignment.dueAt)}.`,
      'Здати можна й пізніше, робота просто буде позначена як пізня.',
    ],
    action: { label: 'Відкрити завдання', url: assignment.url },
    footnote: 'Листи про домашні завдання вимикаються в налаштуваннях L&S.',
  });
}

export function mistakesWaitingEmail(
  context: MistakesEmailContext,
): EmailMessage {
  const count = mistakesLabel(context.due);
  const verb = waitVerb(context.due);
  return compose({
    subject: `${count} ${verb} повторення`,
    paragraphs: [
      `Сьогодні на повторення ${verb} ${count}: питання, на яких ви помилилися раніше.`,
      'Правильна відповідь переводить помилку на наступну сходинку, а після останньої вона зникає зі списку.',
    ],
    action: { label: 'Повторити помилки', url: context.reviewUrl },
    footnote:
      'Ви отримали цей лист, бо увімкнули нагадування про помилки в налаштуваннях L&S. Він приходить не частіше разу на день.',
    footnoteLink: { label: 'Вимкнути ці листи', url: context.unsubscribeUrl },
  });
}

/** «1 питання», «22 питання», «10 питань». */
export function questionsLabel(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  const singularForm = mod10 >= 1 && mod10 <= 4 && (mod100 < 11 || mod100 > 14);
  return `${count} ${singularForm ? 'питання' : 'питань'}`;
}

interface Link {
  label: string;
  url: string;
}

interface EmailParts {
  subject: string;
  heading?: string;
  /** Plain sentences; escaped here, so a caller cannot forget to. */
  paragraphs: string[];
  action: Link;
  footnote: string;
  footnoteLink?: Link;
}

/**
 * The one layout every email shares: the app's paper, ink and indigo, one
 * column, one button.
 *
 * A table and inline styles, because that is what mail clients agree on;
 * colours as hex for the same reason, copied from the light theme in
 * frontend/src/styles/globals.css. The address is repeated under the button
 * for a client that draws no link at all.
 */
function compose(parts: EmailParts): EmailMessage {
  const paragraph = (value: string): string =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.55">${escapeHtml(value)}</p>`;
  const { action, footnoteLink } = parts;

  const html = `<!doctype html>
<html lang="uk">
<body style="margin:0;padding:0;background:#f4f0e6">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f0e6">
<tr><td align="center" style="padding:32px 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;color:#1d1713;font-family:-apple-system,'Segoe UI',Roboto,Arial,sans-serif">
<tr><td style="padding-bottom:28px"><span style="display:inline-block;background:#1d3172;color:#f9f6f0;font-size:15px;font-weight:700;padding:8px 10px">L&amp;S</span></td></tr>
<tr><td>
${parts.heading ? `<h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:400">${escapeHtml(parts.heading)}</h1>` : ''}
${parts.paragraphs.map(paragraph).join('\n')}
<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#1d3172;color:#f9f6f0;font-size:16px;font-weight:600;text-decoration:none;padding:12px 20px">${escapeHtml(action.label)}</a></p>
<p style="margin:0;color:#5e5650;font-size:13px;line-height:1.5">Якщо кнопка не відкривається, скопіюйте адресу в браузер:<br><span style="word-break:break-all">${escapeHtml(action.url)}</span></p>
</td></tr>
<tr><td style="padding-top:28px"><p style="margin:0;border-top:1px solid #d5cdbe;padding-top:16px;color:#5e5650;font-size:13px;line-height:1.5">${escapeHtml(parts.footnote)}${footnoteLink ? ` <a href="${escapeHtml(footnoteLink.url)}" style="color:#5e5650">${escapeHtml(footnoteLink.label)}</a>` : ''}</p></td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    ...(parts.heading ? [parts.heading] : []),
    ...parts.paragraphs,
    `${action.label}: ${action.url}`,
    footnoteLink
      ? `${parts.footnote} ${footnoteLink.label}: ${footnoteLink.url}`
      : parts.footnote,
  ].join('\n\n');

  return { subject: parts.subject, html, text };
}

/**
 * Titles come from teachers, so they reach this template as untrusted text.
 * Escaped rather than trusted: an apostrophe in a subject name should not be
 * able to close an attribute, and a title is not a place for markup.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Kyiv time, because that is where the deadline actually falls. */
function formatDeadline(dueAt: Date): string {
  return new Intl.DateTimeFormat('uk-UA', {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/Kyiv',
  }).format(dueAt);
}
