import { useEffect, useRef, useState } from 'react';
import { subscribeAnnouncements, type Announcement, type Politeness } from '@/lib/announce';
import { speakNumbers } from '@/lib/eth';

/** Tempo mínimo de cada mensagem na região antes da próxima (evita cortar a leitura). */
export const ANNOUNCE_INTERVAL_MS = 1000;

interface Channel {
  queue: Announcement[];
  current: Announcement | null;
  busy: boolean;
  timer: ReturnType<typeof setTimeout> | undefined;
}

const createChannel = (): Channel => ({
  queue: [],
  current: null,
  busy: false,
  timer: undefined,
});

/**
 * Regiões `aria-live` globais (montadas uma vez nos providers), com fila:
 * mensagens saem em ordem, uma por vez (cada uma fica `ANNOUNCE_INTERVAL_MS`);
 * a mesma mensagem repetida enquanto a anterior ainda está na vez é agrupada.
 * Trocar o nó filho (key = id) faz o leitor repetir mensagens iguais depois.
 * `assertive` é só para erro que bloqueia a tarefa. Números saem com vírgula
 * decimal ("1,19 ETH").
 */
function LiveRegion() {
  const [polite, setPolite] = useState<Announcement | null>(null);
  const [assertive, setAssertive] = useState<Announcement | null>(null);
  const channels = useRef<Record<Politeness, Channel>>({
    polite: createChannel(),
    assertive: createChannel(),
  });

  useEffect(() => {
    const all = channels.current;
    const setters = { polite: setPolite, assertive: setAssertive };

    const next = (politeness: Politeness) => {
      const channel = all[politeness];
      const item = channel.queue.shift();
      if (!item) {
        channel.busy = false;
        return;
      }
      channel.busy = true;
      channel.current = item;
      setters[politeness](item);
      channel.timer = setTimeout(() => next(politeness), ANNOUNCE_INTERVAL_MS);
    };

    const unsubscribe = subscribeAnnouncements((announcement) => {
      const channel = all[announcement.politeness];
      const last = channel.queue.at(-1) ?? (channel.busy ? channel.current : null);
      if (last?.message === announcement.message) return;
      channel.queue.push(announcement);
      if (!channel.busy) next(announcement.politeness);
    });
    return () => {
      unsubscribe();
      for (const channel of Object.values(all)) {
        clearTimeout(channel.timer);
        channel.queue = [];
        channel.busy = false;
      }
    };
  }, []);

  return (
    <>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {polite && <span key={polite.id}>{speakNumbers(polite.message)}</span>}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertive && <span key={assertive.id}>{speakNumbers(assertive.message)}</span>}
      </div>
    </>
  );
}

export { LiveRegion };
