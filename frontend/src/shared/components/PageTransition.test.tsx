import { afterEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { PageHeader } from '@/shared/ui/PageHeader';
import { PageTransition } from './PageTransition';

/**
 * Every tab said «L&S». The route names it now, and a page that knows
 * better, a piece of homework or a person, names it more exactly.
 */
describe('the browser tab', () => {
  afterEach(() => {
    document.title = '';
  });

  it('is named by the route, or by the site where the route has no name', () => {
    const { rerender } = render(<PageTransition title="Результат">…</PageTransition>);
    expect(document.title).toBe('Результат | L&S');

    rerender(<PageTransition>…</PageTransition>);
    expect(document.title).toBe('L&S: підготовка до НМТ');
  });

  it('takes the name of what the page shows, on the first render and later', () => {
    const { rerender } = render(
      <PageTransition title="Домашнє завдання">
        <PageHeader title="Рівняння: самостійна" />
      </PageTransition>,
    );
    expect(document.title).toBe('Рівняння: самостійна | L&S');

    rerender(
      <PageTransition title="Домашнє завдання">
        <PageHeader title="Похідна" />
      </PageTransition>,
    );
    expect(document.title).toBe('Похідна | L&S');
  });

  it('keeps a name that reads as a tab where the heading does not', () => {
    render(
      <PageTransition title="Головна">
        <PageHeader title="Що робити" tabTitle="Головна" />
      </PageTransition>,
    );
    expect(document.title).toBe('Головна | L&S');
  });
});
