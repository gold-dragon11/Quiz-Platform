import { useCurrentUser } from '@/shared/hooks/use-current-user';
import { PageHeader } from '@/shared/ui/PageHeader';
import { UserRole } from '@/shared/types/enums';
import { AppearanceSection } from '@/features/user/components/AppearanceSection';
import { ChangePasswordForm } from '@/features/user/components/ChangePasswordForm';
import { DeleteAccountSection } from '@/features/user/components/DeleteAccountSection';
import { EmailSection } from '@/features/user/components/EmailSection';
import { PublicProfileSection } from '@/features/user/components/PublicProfileSection';
import { TutorSharingSection } from '@/features/user/components/TutorSharingSection';

/**
 * `/settings` (RequireAuth) — account settings: who can see the profile and
 * the practice, which emails arrive, the password, and deleting the account. The platform exposes a single
 * authenticated account route for these (docs/05-frontend/routing.md §5), so
 * they live here as distinct sections.
 *
 * There is no language preference: the interface is Ukrainian-only, so the
 * backend's `UserSettings.language` is set once at registration and never
 * shown. The theme is here, but it is the one setting that never reaches the
 * server — it belongs to the browser it was chosen in.
 */
export function SettingsPage(): React.JSX.Element {
  const { data: user } = useCurrentUser();

  // A demo account may change none of this, and offering three forms that each
  // answer «forbidden» is worse than saying so once.
  if (user?.isDemo) {
    return (
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Налаштування" />
        <p className="border-primary text-text-secondary mt-14 max-w-xl border-l pl-5 text-sm">
          Це демо-акаунт. Пароль, публічність профілю й видалення акаунта тут вимкнені, а щоночі все
          повертається до початкового стану, тож тести й домашку можна проходити без жодних наслідків.
        </p>

        {/* The theme lives in this browser and touches nothing the next
            visitor will see, so the demo account keeps it. */}
        <div className="mt-20">
          <AppearanceSection />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Налаштування" />

      <div className="mt-14">
        <AppearanceSection />
      </div>

      <div className="mt-20">
        <PublicProfileSection />
      </div>

      {/* A teacher has no practice to share: they run groups, not join them. */}
      {user && user.role !== UserRole.TEACHER && (
        <div className="mt-20">
          <TutorSharingSection />
        </div>
      )}

      <div className="mt-20">
        <EmailSection />
      </div>

      <div className="mt-20">
        <ChangePasswordForm />
      </div>

      <div className="mt-20">
        <DeleteAccountSection />
      </div>
    </div>
  );
}
