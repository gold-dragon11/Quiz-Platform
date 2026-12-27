import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { api, server } from '@/test/server';
import { renderScreen } from '@/test/render';
import { StudentGroupsPage } from './StudentGroupsPage';

/**
 * Joining a group is when a tutor starts to see the learner's own practice
 * (decision 16). The notice says what is seen and leads to the switch: it once
 * promised «вимкнути в налаштуваннях» while settings had no such switch.
 */
const join = async (selfStudyShared: boolean) => {
  server.use(
    http.get(api('/groups'), () => HttpResponse.json([])),
    http.post(api('/groups/join'), () =>
      HttpResponse.json({
        id: 'g-1',
        name: '11-А',
        teacherName: 'Ірина Мельник',
        subject: { id: 's-1', name: 'Математика', slug: 'mathematics' },
        joinedAt: '2026-12-27T10:00:00.000Z',
        selfStudyShared,
      }),
    ),
  );
  const { user } = renderScreen(<StudentGroupsPage />);
  await user.type(await screen.findByLabelText('Код запрошення'), 'ABCD1234');
  await user.click(screen.getByRole('button', { name: 'Приєднатися' }));
};

describe('StudentGroupsPage — what the tutor sees', () => {
  it('says the tutor sees a summary of all practice, and leads to the switch', async () => {
    await join(true);

    expect(await screen.findByText(/зведення вашої власної практики/)).toHaveTextContent(/за весь час/);
    expect(screen.getByRole('link', { name: 'в налаштуваннях' })).toHaveAttribute('href', '/settings');
  });

  it('says practice stays private when the learner has switched it off', async () => {
    await join(false);

    expect(await screen.findByText(/Показ власної практики у вас вимкнено/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'в налаштуваннях' })).toHaveAttribute('href', '/settings');
  });
});
