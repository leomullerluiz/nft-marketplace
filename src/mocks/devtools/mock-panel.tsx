/**
 * Painel de cenários (só com VITE_ENABLE_MOCK_PANEL). Raiz React própria,
 * fora da aplicação: usa apenas a API de controle dos mocks, que altera o
 * banco simulado e emite pelo servidor Socket.IO. Nunca toca o estado do app.
 */
import { FlaskConical, X } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { inputClasses } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EDITION_LABELS, type EditionId } from '@/contracts';
import { parseEthInput } from '@/lib/eth';
import { cn } from '@/lib/utils';
import { kurioMocks } from '../control/api';
import { SCENARIOS } from '../scenarios/registry';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-2 border-t border-border pt-3">
      <legend className="pr-2 text-caption font-bold uppercase tracking-wider text-muted-foreground">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

export function MockPanel() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const [selected, setSelected] = useState<string[]>(() => kurioMocks.getState().activeScenario);
  const [nftId, setNftId] = useState('emerald-ape-042');
  const [price, setPrice] = useState('');
  const [editionId, setEditionId] = useState<EditionId>('1-50');
  const [available, setAvailable] = useState('');
  const [, refresh] = useState(0);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const run = (message: string, action: () => unknown) => {
    try {
      action();
      setStatus(message);
    } catch (error) {
      setStatus(`Falhou: ${error instanceof Error ? error.message : String(error)}`);
    }
    refresh((n) => n + 1);
  };

  const state = kurioMocks.getState();
  const pending = state.orders.filter((o) => o.order.status === 'pending');
  const toggleScenario = (name: string, checked: boolean) =>
    setSelected((current) => (checked ? [...current, name] : current.filter((n) => n !== name)));

  return (
    <div className="fixed bottom-24 left-4 z-[60] font-sans md:bottom-4">
      {open ? (
        <section
          aria-labelledby={titleId}
          className="flex max-h-[80vh] w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 overflow-y-auto rounded-lg border bg-popover p-4 text-body text-popover-foreground shadow-xl"
        >
          <header className="flex items-center justify-between">
            <h2 id={titleId} className="text-body-lg font-bold">
              Mocks
            </h2>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Fechar painel de mocks"
              onClick={() => setOpen(false)}
            >
              <X />
            </Button>
          </header>

          <Section title="Cenários">
            <div className="grid max-h-48 gap-2 overflow-y-auto pr-1">
              {Object.values(SCENARIOS).map((scenario) => (
                <div key={scenario.name} className="flex items-start gap-2">
                  <Checkbox
                    id={`cenario-${scenario.name}`}
                    checked={selected.includes(scenario.name)}
                    onCheckedChange={(checked) => toggleScenario(scenario.name, checked === true)}
                    className="mt-0.5"
                  />
                  <Label htmlFor={`cenario-${scenario.name}`} className="grid gap-0.5 text-caption">
                    <span className="font-bold">{scenario.name}</span>
                    <span className="font-normal text-muted-foreground">
                      {scenario.description}
                    </span>
                  </Label>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() =>
                  run(`Cenário: ${kurioMocks.setScenario(selected).join(', ')}`, () => {})
                }
              >
                Aplicar
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  run('Estado restaurado. Recarregando…', () => {
                    void kurioMocks.reset(selected).then(() => window.location.reload());
                  })
                }
              >
                Resetar tudo
              </Button>
            </div>
          </Section>

          <Section title="NFT (preço e estoque)">
            <Label htmlFor="mock-nft">Id do NFT</Label>
            <input
              id="mock-nft"
              className={inputClasses}
              value={nftId}
              onChange={(e) => setNftId(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-2">
              <div className="grid gap-1">
                <Label htmlFor="mock-price" className="text-caption">
                  Preço (ETH)
                </Label>
                <input
                  id="mock-price"
                  inputMode="decimal"
                  className={inputClasses}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="mock-edition" className="text-caption">
                  Edição
                </Label>
                <select
                  id="mock-edition"
                  className={inputClasses}
                  value={editionId}
                  onChange={(e) => setEditionId(e.target.value as EditionId)}
                >
                  {(Object.keys(EDITION_LABELS) as EditionId[]).map((id) => (
                    <option key={id} value={id}>
                      {EDITION_LABELS[id]}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1">
                <Label htmlFor="mock-available" className="text-caption">
                  Estoque
                </Label>
                <input
                  id="mock-available"
                  inputMode="numeric"
                  className={inputClasses}
                  value={available}
                  onChange={(e) => setAvailable(e.target.value)}
                />
              </div>
            </div>
            <Button
              size="sm"
              onClick={() =>
                run(`nft.updated emitido para ${nftId}`, () => {
                  const parsedPrice = price ? parseEthInput(price) : undefined;
                  if (price && !parsedPrice) throw new Error('preço inválido');
                  kurioMocks.nft.update(nftId, {
                    ...(parsedPrice ? { price: parsedPrice } : {}),
                    ...(available !== ''
                      ? { editions: [{ id: editionId, available: Number(available) }] }
                      : {}),
                  });
                })
              }
            >
              Aplicar mudança
            </Button>
          </Section>

          <Section title="Tempo real">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  run(`${kurioMocks.socket.drop()} conexão(ões) derrubada(s)`, () => {})
                }
              >
                Derrubar socket
              </Button>
              <Button
                size="sm"
                variant="outline"
                aria-pressed={state.socket.offline}
                onClick={() =>
                  run(state.socket.offline ? 'Socket online' : 'Socket offline', () =>
                    kurioMocks.socket.setOffline(!state.socket.offline),
                  )
                }
              >
                {state.socket.offline ? 'Religar socket' : 'Socket offline'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  run('Último evento reenviado (duplicata)', () => kurioMocks.socket.replayLast())
                }
              >
                Reenviar último evento
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  run(`Evento antigo de ${nftId}`, () => kurioMocks.socket.emitStale(nftId))
                }
              >
                Evento antigo
              </Button>
            </div>
            <p className="text-caption text-muted-foreground">
              Conexões abertas: {state.socket.connections}
            </p>
          </Section>

          <Section title="Pedidos pendentes">
            {pending.length === 0 ? (
              <p className="text-caption text-muted-foreground">Nenhum pedido pendente.</p>
            ) : (
              <ul className="grid gap-2">
                {pending.map(({ order }) => (
                  <li
                    key={order.id}
                    className="flex items-center justify-between gap-2 text-caption"
                  >
                    <span>{order.number}</span>
                    <span className="flex gap-1">
                      <Button
                        size="sm"
                        onClick={() =>
                          run(`${order.number} confirmado`, () =>
                            kurioMocks.orders.resolve(order.id, 'confirmed'),
                          )
                        }
                      >
                        Confirmar
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          run(`${order.number} recusado`, () =>
                            kurioMocks.orders.resolve(order.id, 'rejected'),
                          )
                        }
                      >
                        Recusar
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Sessão">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                run(`${kurioMocks.session.expire()} sessão(ões) expirada(s)`, () => {})
              }
            >
              Expirar sessões
            </Button>
          </Section>

          <p
            role="status"
            aria-live="polite"
            className={cn(
              'min-h-5 text-caption',
              status.startsWith('Falhou') ? 'text-destructive-text' : 'text-accent-foreground',
            )}
          >
            {status}
          </p>
        </section>
      ) : (
        <Button
          shape="pill"
          variant="secondary"
          className="shadow-lg"
          onClick={() => {
            // Os cenários podem ter mudado por fora (testes, ?__scenario, API de controle).
            setSelected(kurioMocks.getState().activeScenario);
            setOpen(true);
          }}
          aria-label="Abrir painel de mocks"
        >
          <FlaskConical /> Mocks
        </Button>
      )}
    </div>
  );
}
