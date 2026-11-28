import { ArrowLeft, Clock } from 'lucide-react';
import { useRef } from 'react';
import { Wordmark } from '@/components/layout/basics';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LoginForm, type LoginFormProps } from './login-form';
import { SignUpForm, type SignUpFormProps } from './sign-up-form';
import { SocialLoginButtons } from './social-login-buttons';

export type AuthTab = 'entrar' | 'cadastro';

const COPY: Record<AuthTab, { title: string; description: string }> = {
  entrar: {
    title: 'Entrar',
    description: 'Entre para gerenciar sua carteira, coleção e perfil de criador.',
  },
  cadastro: {
    title: 'Criar perfil de colecionador',
    description: 'Crie seu perfil de colecionador e conecte uma carteira quando quiser.',
  },
};

export interface AuthDialogProps {
  open: boolean;
  tab: AuthTab;
  onTabChange: (tab: AuthTab) => void;
  /** X, Esc, overlay ou "voltar" (mobile). */
  onClose: () => void;
  /** Mostra "Sua sessão expirou…" acima do login. */
  sessionExpired?: boolean;
  login: LoginFormProps;
  signUp: SignUpFormProps;
}

/** Aviso exibido quando o login vem de uma sessão expirada. */
export function SessionExpiredNotice() {
  return (
    <div
      role="alert"
      className="flex items-start gap-2 rounded-md border border-coral bg-secondary p-3 text-body"
    >
      <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-coral" />
      <span>Sua sessão expirou. Entre novamente para continuar de onde parou.</span>
    </div>
  );
}

/**
 * Login/Cadastro: modal com abas no desktop/tablet; tela cheia no mobile
 * (< 768px), com "voltar", wordmark e links entre as telas no lugar das abas.
 * Foco preso no diálogo e devolvido a quem abriu ao fechar (Radix).
 */
export function AuthDialog({
  open,
  tab,
  onTabChange,
  onClose,
  sessionExpired = false,
  login,
  signUp,
}: AuthDialogProps) {
  const copy = COPY[tab];
  // Aberto pela URL (sem DialogTrigger): o Radix não sabe a quem devolver o foco.
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        ref={contentRef}
        onOpenAutoFocus={(event) => {
          const active = document.activeElement;
          returnFocusRef.current =
            active instanceof HTMLElement && active !== document.body ? active : null;
          // Desktop: direto no primeiro campo. Mobile (tela cheia): no título,
          // sem abrir o teclado virtual antes de a pessoa escolher o campo.
          const wide = window.matchMedia('(min-width: 768px)').matches;
          const target = wide
            ? contentRef.current?.querySelector<HTMLElement>(
                '[role="tabpanel"][data-state="active"] input',
              )
            : titleRef.current;
          if (target) {
            event.preventDefault();
            target.focus();
          }
        }}
        onCloseAutoFocus={(event) => {
          const target = returnFocusRef.current;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus();
          }
        }}
        className="max-h-dvh gap-0 overflow-y-auto max-md:inset-0 max-md:h-dvh max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:border-0 max-md:p-6 max-md:pt-4 md:max-w-md"
        closeClassName="max-md:hidden"
      >
        <div className="mb-6 grid grid-cols-[2.75rem_1fr_2.75rem] items-center md:hidden">
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-full border border-input-strong"
            aria-label="Voltar"
            onClick={onClose}
          >
            <ArrowLeft />
          </Button>
        </div>
        <Wordmark className="mb-6 block text-center text-display-sm md:hidden" />
        <DialogTitle asChild>
          <h1
            ref={titleRef}
            tabIndex={-1}
            className="mb-2 text-center text-title focus:outline-none md:sr-only"
          >
            {copy.title}
          </h1>
        </DialogTitle>

        <Tabs value={tab} onValueChange={(value) => onTabChange(value as AuthTab)}>
          <TabsList className="mb-4 hidden w-full md:flex">
            <TabsTrigger value="entrar">Entrar</TabsTrigger>
            <TabsTrigger value="cadastro">Criar conta</TabsTrigger>
          </TabsList>
          <DialogDescription className="mb-4 max-md:text-center">
            {copy.description}
          </DialogDescription>

          <TabsContent value="entrar" className="mt-0 grid gap-6">
            {sessionExpired && <SessionExpiredNotice />}
            <LoginForm {...login} />
            <SocialLoginButtons />
            <p className="text-center text-body md:hidden">
              Novo na Kurio?{' '}
              <Button variant="link" onClick={() => onTabChange('cadastro')}>
                Crie uma conta
              </Button>
            </p>
          </TabsContent>
          <TabsContent value="cadastro" className="mt-0 grid gap-6">
            <SignUpForm {...signUp} />
            <SocialLoginButtons />
            <p className="text-center text-body md:hidden">
              Já tem uma conta?{' '}
              <Button variant="link" onClick={() => onTabChange('entrar')}>
                Entre
              </Button>
            </p>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
