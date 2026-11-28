import { useRouter, useRouterState } from '@tanstack/react-router';
import { AuthDialog, type AuthSubmitResult, type AuthTab } from '@/components/marketplace/auth';
import { useSessionFacade, type SessionResult } from '@/facades/session';
import { withAuthDialog, withoutAuthParams } from '@/lib/auth-href';
import { isSafeRedirect } from '@/lib/safe-redirect';

/**
 * - `route`: `/entrar` e `/cadastro` (acesso direto ou guard), com a Início ao fundo.
 * - `overlay`: `?auth=entrar|cadastro` sobre a tela atual (botão Entrar do header).
 */
export type AuthDialogMode = 'route' | 'overlay';

const CREDENTIALS_MESSAGE = 'E-mail ou senha incorretos';

function toFormResult(result: SessionResult): AuthSubmitResult {
  if (result.ok) return { ok: true };
  const { code, message, fieldErrors } = result.error;
  return {
    ok: false,
    message: code === 'INVALID_CREDENTIALS' ? CREDENTIALS_MESSAGE : message,
    fieldErrors,
  };
}

interface AuthDialogContainerProps {
  tab: AuthTab;
  mode: AuthDialogMode;
}

/** Diálogo de login/cadastro ligado à URL e à facade de sessão. */
export function AuthDialogContainer({ tab, mode }: AuthDialogContainerProps) {
  const router = useRouter();
  const session = useSessionFacade();
  const location = useRouterState({ select: (state) => state.location });
  const search = location.search as { redirect?: unknown; motivo?: unknown };
  const redirect = isSafeRedirect(search.redirect) ? search.redirect : undefined;
  const sessionExpired = mode === 'route' && search.motivo === 'sessao-expirada';
  // Após entrar: o destino guardado; no diálogo sobre uma tela, a própria tela.
  const returnTo = redirect ?? (mode === 'route' ? '/' : withoutAuthParams(location.href));

  const close = () => {
    if (mode === 'overlay') {
      void router.navigate({ href: withoutAuthParams(location.href), replace: true });
    } else if (router.history.canGoBack()) {
      // O guard substitui a rota privada por /entrar: voltar leva à tela anterior,
      // sem cair de novo no login.
      router.history.back();
    } else {
      void router.navigate({ to: '/', replace: true });
    }
  };

  const changeTab = (next: AuthTab) => {
    if (next === tab) return;
    if (mode === 'overlay') {
      void router.navigate({ href: withAuthDialog(location.href, next, returnTo), replace: true });
    } else if (next === 'entrar') {
      void router.navigate({ to: '/entrar', search: { redirect }, replace: true });
    } else {
      void router.navigate({ to: '/cadastro', search: { redirect }, replace: true });
    }
  };

  return (
    <AuthDialog
      open
      tab={tab}
      onTabChange={changeTab}
      onClose={close}
      sessionExpired={sessionExpired}
      login={{
        pending: session.pending.login,
        onSubmit: async (values) => toFormResult(await session.login(values, { returnTo })),
      }}
      signUp={{
        pending: session.pending.register,
        onSubmit: async (values) => toFormResult(await session.register(values, { returnTo })),
      }}
    />
  );
}
