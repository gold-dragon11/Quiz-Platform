import { motion } from 'framer-motion';
import { useLayoutEffect, type PropsWithChildren } from 'react';
import { TRANSITION, fadeInUp } from '@/shared/constants/motion';
import { documentTitle } from '@/shared/hooks/use-document-title';

interface PageTransitionProps {
  /** What the browser tab is called on this route; the site's name without it. */
  title?: string;
}

/**
 * Subtle fade/slide applied to every route transition, per
 * docs/07-design/motion.md ("Page Transitions") and
 * docs/05-frontend/animations.md §7. Durations, easing, and variants come
 * from the centralized motion presets (Phase 6.1 decision F12) — no inline
 * magic numbers.
 *
 * Names the browser tab too, because it is the one thing every route is
 * wrapped in: a dozen tabs that all said «L&S» could not be told apart, and a
 * screen reader announced each new page by the same name. A page that knows a
 * better name than its route says it with `useDocumentTitle`.
 */
export function PageTransition({
  children,
  title,
}: PropsWithChildren<PageTransitionProps>): React.JSX.Element {
  useLayoutEffect(() => {
    document.title = documentTitle(title);
  }, [title]);

  return (
    <motion.div variants={fadeInUp} initial="initial" animate="animate" transition={TRANSITION.page}>
      {children}
    </motion.div>
  );
}
