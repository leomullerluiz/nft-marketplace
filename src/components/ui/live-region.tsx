import { useEffect, useState } from 'react';
import { subscribeAnnouncements, type Announcement } from '@/lib/announce';

/**
 * Regiões `aria-live` globais (montadas uma vez nos providers). As regiões
 * existem desde o primeiro render; trocar o nó filho (key = id) faz o leitor
 * de tela anunciar inclusive mensagens repetidas.
 */
function LiveRegion() {
  const [polite, setPolite] = useState<Announcement | null>(null);
  const [assertive, setAssertive] = useState<Announcement | null>(null);

  useEffect(
    () =>
      subscribeAnnouncements((announcement) => {
        if (announcement.politeness === 'assertive') setAssertive(announcement);
        else setPolite(announcement);
      }),
    [],
  );

  return (
    <>
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {polite && <span key={polite.id}>{polite.message}</span>}
      </div>
      <div role="alert" aria-live="assertive" aria-atomic="true" className="sr-only">
        {assertive && <span key={assertive.id}>{assertive.message}</span>}
      </div>
    </>
  );
}

export { LiveRegion };
