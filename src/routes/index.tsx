import { createFileRoute } from '@tanstack/react-router';

// Placeholder da Início; a tela real entra na SPEC-10 e o layout na SPEC-07.
export const Route = createFileRoute('/')({
  component: HomePlaceholder,
});

function HomePlaceholder() {
  return (
    <main id="conteudo" className="min-h-screen">
      <h1 className="sr-only">Kurio — Marketplace de NFTs</h1>
    </main>
  );
}
