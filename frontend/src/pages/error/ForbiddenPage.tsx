import { Link } from 'react-router-dom';
import { ROUTES } from '@/shared/constants/routes';
import { useDocumentTitle } from '@/shared/hooks/use-document-title';

/**
 * 403 surface shown in place (no redirect) when a non-admin reaches an admin
 * route (Phase 6.1 decision F4). Keeping the user on the page — rather than
 * bouncing them to login — makes the authorization boundary explicit.
 */
export function ForbiddenPage(): React.JSX.Element {
  useDocumentTitle('Немає доступу');

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <h1 className="text-text-primary text-3xl font-semibold">403</h1>
      <p className="text-text-muted">У вас немає доступу до цієї сторінки.</p>
      <Link to={ROUTES.dashboard} className="text-primary hover:text-primary-hover">
        На головну
      </Link>
    </div>
  );
}
