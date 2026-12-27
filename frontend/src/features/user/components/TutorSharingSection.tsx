import { Alert } from '@/shared/ui/Alert';
import { Checkbox } from '@/shared/ui/Checkbox';
import { Skeleton } from '@/shared/ui/Skeleton';
import { isApiError } from '@/shared/utils/apply-api-error';
import { toast } from '@/stores/toast-store';
import { useSettingsSwitches, useUpdateSettingsSwitches } from '@/features/user/hooks/use-settings-switches';

/**
 * Whether tutors see a summary of the learner's own practice (decisions 04 and
 * 16). On by default, which is only fair while this switch exists: the notice
 * on joining a group, the privacy policy and the landing page all send the
 * learner here to turn it off.
 *
 * The text lists what the tutor's page shows, field by field, including the
 * two things nobody would guess: it covers practice from before joining, and
 * the tutor is told when it is switched off.
 */
export function TutorSharingSection(): React.JSX.Element {
  const settings = useSettingsSwitches();
  const update = useUpdateSettingsSwitches();

  return (
    <section>
      <h2 className="section-title border-border border-b pb-3">Що бачить репетитор</h2>
      <p className="text-text-secondary mt-6 max-w-xl text-sm">
        Домашні завдання своєї групи репетитор бачить завжди. З ваших власних тестів він отримує лише зведення
        з предмета групи за весь час: скільки тестів і відповідей, яка точність, які теми і коли ви займалися
        востаннє. Самих тестів і відповідей він не бачить.
      </p>

      {settings.isPending ? (
        <Skeleton className="mt-6 h-6" />
      ) : settings.isError ? (
        <Alert variant="error" className="mt-6">
          Не вдалося завантажити. Оновіть сторінку.
        </Alert>
      ) : (
        <>
          <div className="mt-6">
            <Checkbox
              label="Показувати репетиторам зведення моєї практики"
              checked={settings.data.shareSelfStudyWithTutors}
              disabled={update.isPending}
              onChange={(event) =>
                update.mutate(
                  { shareSelfStudyWithTutors: event.target.checked },
                  {
                    onSuccess: (next) =>
                      toast.success(
                        next.shareSelfStudyWithTutors
                          ? 'Репетитори знову бачать зведення вашої практики.'
                          : 'Репетитори більше не бачать вашої практики.',
                      ),
                    onError: (error) =>
                      toast.error(isApiError(error) ? error.message : 'Не вдалося змінити налаштування.'),
                  },
                )
              }
            />
          </div>
          <p className="text-text-muted mt-3 max-w-xl text-sm">
            Діє одразу для всіх ваших груп. Якщо вимкнути, замість зведення репетитор побачить, що ви його
            приховали.
          </p>
        </>
      )}
    </section>
  );
}
