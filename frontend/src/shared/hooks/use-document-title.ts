import { useEffect } from 'react';

/** The landing page's title, the same words index.html is served with. */
export const SITE_TITLE = 'L&S: підготовка до НМТ';

/** «Статистика | L&S»; the name of the site alone where a page has none. */
export function documentTitle(title?: string): string {
  return title ? `${title} | L&S` : SITE_TITLE;
}

/**
 * Names the browser tab after what the page shows: a piece of homework, a
 * topic, a person.
 *
 * The route already gave the tab a general name (PageTransition), in a layout
 * effect; this one runs after it, so the particular name wins whether the data
 * was there on the first render or came later.
 */
export function useDocumentTitle(title: string | undefined): void {
  useEffect(() => {
    if (title) {
      document.title = documentTitle(title);
    }
  }, [title]);
}
