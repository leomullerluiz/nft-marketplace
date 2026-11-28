import { useMutation } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import type { LoginInput, RegisterInput, User } from '@/contracts';
import { useSessionRuntime } from './session-context';
import type { AuthOptions, SessionResult } from './session-controller';
import type { SessionState } from './session-store';

export interface SessionFacade {
  state: SessionState;
  user: User | null;
  /** Nunca lança: falhas voltam como `{ ok: false, error }` para o formulário. */
  login(input: LoginInput, options?: AuthOptions): Promise<SessionResult>;
  register(input: RegisterInput, options?: AuthOptions): Promise<SessionResult>;
  logout(): Promise<void>;
  pending: { login: boolean; register: boolean; logout: boolean };
}

interface AuthVariables<T> {
  input: T;
  options?: AuthOptions;
}

/** Sessão para a UI: estado atual, ações e envio em andamento (evita duplo envio). */
export function useSessionFacade(): SessionFacade {
  const { store, controller } = useSessionRuntime();
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState);

  const login = useMutation({
    mutationFn: ({ input, options }: AuthVariables<LoginInput>) => controller.login(input, options),
  });
  const register = useMutation({
    mutationFn: ({ input, options }: AuthVariables<RegisterInput>) =>
      controller.register(input, options),
  });
  const logout = useMutation({ mutationFn: () => controller.logout() });

  return {
    state,
    user: state.status === 'authenticated' ? state.user : null,
    login: (input, options) => login.mutateAsync({ input, options }),
    register: (input, options) => register.mutateAsync({ input, options }),
    logout: () => logout.mutateAsync(),
    pending: { login: login.isPending, register: register.isPending, logout: logout.isPending },
  };
}
