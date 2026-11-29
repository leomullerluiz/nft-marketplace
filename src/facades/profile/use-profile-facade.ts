import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useContext, useEffect, useRef, useState } from 'react';
import {
  AvatarFileSchema,
  type ChangePasswordInput,
  type ErrorCode,
  type Profile,
  type UpdateProfileInput,
} from '@/contracts';
import { announce } from '@/lib/announce';
import { notify } from '@/lib/notify';
import { api } from '@/services/api';
import { normalizeError, type AppError } from '@/services/http';
import { useSessionUserId } from '../cart/use-cart-scope';
import { SessionRuntimeContext } from '../session/session-context';
import { toFacadeState, type Facade } from '../shared/view-state';
import { profileKeys, profileQueries } from './profile.queries';

/** Erro pronto para o formulário (campo → mensagem). */
export interface ProfileFormError {
  code: ErrorCode;
  message: string;
  fieldErrors: Partial<Record<string, string>>;
}

export type ProfileResult<T = void> =
  { ok: true; value: T } | { ok: false; error: ProfileFormError };

export interface ProfileFacade extends Facade<Profile> {
  /** Avatar exibido: o preview local enquanto envia, senão o salvo. */
  avatarUrl: string | null;
  avatarError: string | null;
  update(input: Omit<UpdateProfileInput, 'version'>): Promise<ProfileResult<Profile>>;
  /** Preview imediato; em falha volta ao anterior. */
  uploadAvatar(file: File): Promise<void>;
  removeAvatar(): Promise<void>;
  changePassword(input: ChangePasswordInput): Promise<ProfileResult>;
  pending: { update: boolean; avatar: boolean; password: boolean };
}

export const VERSION_CONFLICT_MESSAGE =
  'Seu perfil foi alterado em outra aba. Revise e salve novamente.';

function toFormError(error: AppError): ProfileFormError {
  const fieldErrors: Partial<Record<string, string>> = {};
  for (const [field, messages] of Object.entries(error.fieldErrors)) {
    if (messages[0]) fieldErrors[field] = messages[0];
  }
  return { code: error.code, message: error.message, fieldErrors };
}

/** Perfil do colecionador: dados, avatar e senha. */
export function useProfileFacade(): ProfileFacade {
  const queryClient = useQueryClient();
  const userId = useSessionUserId();
  // Fora do app (testes de facade) pode não haver sessão para sincronizar.
  const session = useContext(SessionRuntimeContext);
  const queryKey = profileKeys.detail(userId ?? 'visitante');
  const result = useQuery({
    ...profileQueries.detail(userId ?? 'visitante'),
    enabled: Boolean(userId),
  });

  const [preview, setPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);

  const setPreviewUrl = (url: string | null) => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = url;
    setPreview(url);
  };
  // Saiu da tela: libera o objectURL do preview.
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );

  const syncSession = (
    patch: Partial<Pick<Profile, 'displayName' | 'username' | 'email' | 'avatarUrl'>>,
  ) => void session?.controller.updateUser(patch);

  const updateMutation = useMutation({
    mutationFn: (input: UpdateProfileInput) => api.profile.update(input),
  });
  const avatarMutation = useMutation({
    mutationFn: (file: File | null) =>
      file
        ? api.profile.uploadAvatar(file).then((r) => r.avatarUrl)
        : api.profile.removeAvatar().then(() => null),
  });
  const passwordMutation = useMutation({
    mutationFn: (input: ChangePasswordInput) => api.profile.changePassword(input),
  });

  const saveAvatar = (avatarUrl: string | null) => {
    queryClient.setQueryData<Profile>(queryKey, (old) => (old ? { ...old, avatarUrl } : old));
    syncSession({ avatarUrl });
  };

  return {
    ...toFacadeState(result),
    avatarUrl: preview ?? result.data?.avatarUrl ?? null,
    avatarError,

    async update(input) {
      const version = queryClient.getQueryData<Profile>(queryKey)?.version;
      if (!version)
        return {
          ok: false,
          error: { code: 'NOT_FOUND', message: 'Perfil não carregado.', fieldErrors: {} },
        };
      try {
        const profile = await updateMutation.mutateAsync({ ...input, version });
        queryClient.setQueryData(queryKey, profile);
        syncSession({
          displayName: profile.displayName,
          username: profile.username,
          email: profile.email,
        });
        notify.success('Perfil atualizado');
        announce('Perfil atualizado');
        return { ok: true, value: profile };
      } catch (cause) {
        const error = normalizeError(cause);
        if (error.code === 'VERSION_CONFLICT') {
          await queryClient.invalidateQueries({ queryKey });
          notify.warning(VERSION_CONFLICT_MESSAGE, { id: 'profile-version' });
          return { ok: false, error: { ...toFormError(error), message: VERSION_CONFLICT_MESSAGE } };
        }
        return { ok: false, error: toFormError(error) };
      }
    },

    async uploadAvatar(file) {
      const check = AvatarFileSchema.safeParse(file);
      if (!check.success) {
        setAvatarError(check.error.issues[0]?.message ?? 'Arquivo inválido');
        return;
      }
      setAvatarError(null);
      setPreviewUrl(URL.createObjectURL(file));
      try {
        const avatarUrl = await avatarMutation.mutateAsync(file);
        saveAvatar(avatarUrl);
        announce('Foto do perfil atualizada');
      } catch (cause) {
        const error = normalizeError(cause);
        setAvatarError(
          error.fieldErrors.file?.[0] ?? 'Não foi possível enviar a imagem. Tente novamente.',
        );
      } finally {
        // Sucesso: passa a valer a imagem salva; falha: volta à anterior.
        setPreviewUrl(null);
      }
    },

    async removeAvatar() {
      const previous = queryClient.getQueryData<Profile>(queryKey)?.avatarUrl ?? null;
      setAvatarError(null);
      saveAvatar(null);
      try {
        await avatarMutation.mutateAsync(null);
        announce('Foto do perfil removida');
      } catch {
        saveAvatar(previous);
        setAvatarError('Não foi possível remover a foto. Tente novamente.');
      }
    },

    async changePassword(input) {
      try {
        await passwordMutation.mutateAsync(input);
        notify.success('Senha alterada', {
          description: 'As outras sessões desta conta foram encerradas.',
        });
        return { ok: true, value: undefined };
      } catch (cause) {
        return { ok: false, error: toFormError(normalizeError(cause)) };
      }
    },

    pending: {
      update: updateMutation.isPending,
      avatar: avatarMutation.isPending,
      password: passwordMutation.isPending,
    },
  };
}
