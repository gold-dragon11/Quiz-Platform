import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { userApi } from '@/features/user/api/user.api';
import type { SettingsSwitches } from '@/features/user/types/user.types';

export const SETTINGS_SWITCHES_QUERY_KEY = ['users', 'me', 'settings'] as const;

/** The emails and what tutors see. Not for the demo account, whose settings are closed. */
export function useSettingsSwitches(enabled = true) {
  return useQuery({
    queryKey: SETTINGS_SWITCHES_QUERY_KEY,
    queryFn: () => userApi.getSettingsSwitches(),
    enabled,
  });
}

/** Changes one or more; the answer replaces the cached set. */
export function useUpdateSettingsSwitches() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: Partial<SettingsSwitches>) => userApi.updateSettingsSwitches(patch),
    onSuccess: (settings) => {
      queryClient.setQueryData(SETTINGS_SWITCHES_QUERY_KEY, settings);
    },
  });
}
