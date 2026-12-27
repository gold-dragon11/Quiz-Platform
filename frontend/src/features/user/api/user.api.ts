import { apiClient } from '@/lib/api-client';
import type {
  ChangePasswordPayload,
  PublicProfile,
  StudyView,
  SettingsSwitches,
  UpdateProfilePayload,
} from '@/features/user/types/user.types';

/**
 * User Account feature API layer (Phase 6.3) — typed wrappers over the shared
 * apiClient for the `/users/me` write endpoints. No feature touches Axios
 * directly. Password change and account deletion respond 204 (empty body), so
 * they resolve to `void`; the backend revokes refresh sessions on both.
 *
 * There are no read wrappers here any more: `/users/me` and `/users/me/avatar`
 * returned fields `/auth/me` already carries, and the session summary is
 * cached app-wide, so the profile screen reads that instead of fetching the
 * same account twice on every visit.
 */
export const userApi = {
  /** PATCH /users/me/profile — partial update; returns the merged profile (docs §9). */
  async updateProfile(payload: UpdateProfilePayload): Promise<void> {
    await apiClient.patch('/users/me/profile', payload);
  },

  /** PATCH /users/me/password — 204; revokes refresh sessions (docs §6). */
  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await apiClient.patch('/users/me/password', payload);
  },

  /** GET /users/{username} — public, works without a session (docs §12). */
  async getPublicProfile(username: string): Promise<PublicProfile> {
    const { data } = await apiClient.get<PublicProfile>(`/users/${encodeURIComponent(username)}`);
    return data;
  },

  /** PATCH /users/me/settings — only the public-profile switch is offered. */
  async setPublicProfileEnabled(publicProfileEnabled: boolean): Promise<void> {
    await apiClient.patch('/users/me/settings', { publicProfileEnabled });
  },

  /** GET /users/me/study — the learner's subjects and the first-screen flag (docs §13). */
  async getStudy(): Promise<StudyView> {
    const { data } = await apiClient.get<StudyView>('/users/me/study');
    return data;
  },

  /** PUT /users/me/study — answers the first screen; an empty list skips it (docs §13). */
  async updateStudy(subjectIds: string[]): Promise<StudyView> {
    const { data } = await apiClient.put<StudyView>('/users/me/study', { subjectIds });
    return data;
  },

  /** GET /users/me/settings — read for the switches the screen shows (docs §11). */
  async getSettingsSwitches(): Promise<SettingsSwitches> {
    const { data } = await apiClient.get<SettingsSwitches>('/users/me/settings');
    return {
      assignmentEmailsEnabled: data.assignmentEmailsEnabled,
      mistakeEmailsEnabled: data.mistakeEmailsEnabled,
      shareSelfStudyWithTutors: data.shareSelfStudyWithTutors,
    };
  },

  /** PATCH /users/me/settings — one or more of the switches (docs §11). */
  async updateSettingsSwitches(patch: Partial<SettingsSwitches>): Promise<SettingsSwitches> {
    const { data } = await apiClient.patch<SettingsSwitches>('/users/me/settings', patch);
    return {
      assignmentEmailsEnabled: data.assignmentEmailsEnabled,
      mistakeEmailsEnabled: data.mistakeEmailsEnabled,
      shareSelfStudyWithTutors: data.shareSelfStudyWithTutors,
    };
  },

  /** POST /notifications/unsubscribe — public; the token from the email is the whole authorisation. */
  async unsubscribe(token: string): Promise<void> {
    await apiClient.post('/notifications/unsubscribe', { token });
  },

  /** DELETE /users/me — 204 soft delete; revokes refresh sessions (docs §7). */
  async deleteAccount(): Promise<void> {
    await apiClient.delete('/users/me');
  },
};
