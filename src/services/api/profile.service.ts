import {
  AvatarResponseSchema,
  ProfileSchema,
  type AvatarResponse,
  type ChangePasswordInput,
  type Profile,
  type UpdateProfileInput,
} from '@/contracts';
import { http, parseResponse } from '../http';

export const profileService = {
  get: (signal?: AbortSignal): Promise<Profile> =>
    http
      .get('/me/profile', { signal })
      .then((r) => parseResponse(ProfileSchema, r.data, 'GET /me/profile')),

  update: (input: UpdateProfileInput): Promise<Profile> =>
    http
      .patch('/me/profile', input)
      .then((r) => parseResponse(ProfileSchema, r.data, 'PATCH /me/profile')),

  /** multipart/form-data com o campo `file` (o navegador define o boundary). */
  uploadAvatar: (file: File): Promise<AvatarResponse> => {
    const form = new FormData();
    form.append('file', file);
    return http
      .put('/me/avatar', form)
      .then((r) => parseResponse(AvatarResponseSchema, r.data, 'PUT /me/avatar'));
  },

  removeAvatar: (): Promise<void> => http.delete('/me/avatar').then(() => undefined),

  changePassword: (input: ChangePasswordInput): Promise<void> =>
    http.post('/me/password', input).then(() => undefined),
};
