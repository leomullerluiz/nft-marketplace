import { useBlocker } from '@tanstack/react-router';
import { useState } from 'react';
import {
  AvatarUploader,
  CollectorProfileForm,
  PasswordChangeForm,
  ProfileSkeleton,
  stripEnsSuffix,
  type AccountSubmitResult,
} from '@/components/marketplace/account';
import { ErrorState } from '@/components/marketplace/shared/states';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useProfileFacade, type ProfileResult } from '@/facades/profile';

function toFormResult(result: ProfileResult<unknown>): AccountSubmitResult {
  if (result.ok) return { ok: true };
  return { ok: false, message: result.error.message, fieldErrors: result.error.fieldErrors };
}

/** Pergunta antes de sair da página com alterações não salvas. */
function UnsavedChangesGuard({ dirty }: { dirty: boolean }) {
  const blocker = useBlocker({
    shouldBlockFn: () => dirty,
    enableBeforeUnload: () => dirty,
    withResolver: true,
  });
  return (
    <AlertDialog open={blocker.status === 'blocked'}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Sair sem salvar?</AlertDialogTitle>
          <AlertDialogDescription>
            Você tem alterações no perfil que ainda não foram salvas.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={() => blocker.reset?.()}>
            Continuar editando
          </AlertDialogCancel>
          <AlertDialogAction onClick={() => blocker.proceed?.()}>Sair sem salvar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Perfil do colecionador: foto, dados e troca de senha. */
export function ProfilePage() {
  const profile = useProfileFacade();
  const [dirty, setDirty] = useState(false);
  const data = profile.data;

  return (
    <div className="grid gap-10">
      <h1 className="text-display-sm">Perfil do colecionador</h1>
      {profile.view === 'loading' && <ProfileSkeleton />}
      {profile.view === 'error' && (
        <ErrorState
          title="Não foi possível carregar o perfil"
          description={profile.error?.message}
          onRetry={profile.retry}
        />
      )}
      {data && (
        <>
          <section aria-labelledby="perfil-dados" className="grid gap-6">
            <h2 id="perfil-dados" className="sr-only">
              Dados do perfil
            </h2>
            <AvatarUploader
              src={profile.avatarUrl}
              name={data.displayName}
              uploading={profile.pending.avatar}
              error={profile.avatarError}
              onSelect={(file) => void profile.uploadAvatar(file)}
              onRemove={() => void profile.removeAvatar()}
            />
            <CollectorProfileForm
              // Nova versão salva (ou vinda de outra aba): o formulário recomeça dela.
              key={data.version}
              defaultValues={{
                displayName: data.displayName,
                username: data.username,
                email: data.email,
                ensName: stripEnsSuffix(data.ensName),
                walletNickname: data.walletNickname ?? '',
              }}
              pending={profile.pending.update}
              onDirtyChange={setDirty}
              onSubmit={async (values) => toFormResult(await profile.update(values))}
            />
          </section>
          <section
            aria-labelledby="perfil-senha"
            className="grid gap-6 border-t border-border pt-8"
          >
            <h2 id="perfil-senha" className="text-title font-bold">
              Alterar senha
            </h2>
            <PasswordChangeForm
              pending={profile.pending.password}
              onSubmit={async (values) => toFormResult(await profile.changePassword(values))}
            />
          </section>
          <UnsavedChangesGuard dirty={dirty} />
        </>
      )}
    </div>
  );
}
