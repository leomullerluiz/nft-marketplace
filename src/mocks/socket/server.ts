/**
 * Servidor Socket.IO simulado (MSW `ws` + @mswjs/socket.io-binding).
 *
 * - O binding responde o handshake do Engine.IO/Socket.IO sozinho, mas não
 *   envia `ping`: sem heartbeat, o socket.io-client cairia por "ping timeout"
 *   a cada ~30s. Por isso enviamos o pacote `2` (ping) periodicamente.
 * - Usuário identificado pelo token na query string (`?token=`): o binding não
 *   lê o `auth` do pacote CONNECT.
 * - A interceptação de WebSocket do MSW roda na thread da página (não no
 *   Service Worker): cada aba tem o seu "servidor".
 */
import { toSocketIo } from '@mswjs/socket.io-binding';
import { ws } from 'msw';
import { env } from '@/lib/env';
import { lookupSession } from '../db/repositories/sessions';
import { currentScenario } from '../scenarios/runtime';
import { socketRegistry, socketState } from './registry';

export const HEARTBEAT_INTERVAL_MS = 20_000;

type ClientConnection = Parameters<
  Parameters<ReturnType<typeof ws.link>['addEventListener']>[1]
>[0]['client'];

/**
 * Recusa como numa rede real: `error` seguido de `close`. Só `close` não basta:
 * enquanto a conexão abre, o Manager do Socket.IO só reage a erro, e o cliente
 * ficaria esperando o handshake para sempre (sem `connect_error` nem reconexão).
 */
function refuse(client: ClientConnection): void {
  setTimeout(() => {
    const socket = (client as unknown as { socket?: EventTarget }).socket;
    socket?.dispatchEvent(new Event('error'));
    client.close(4002, 'unavailable');
  }, 0);
}

const escaped = env.VITE_SOCKET_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const realtime = ws.link(new RegExp(`^${escaped}(/.*)?$`));

export const socketHandler = realtime.addEventListener('connection', (connection) => {
  const { client } = connection;
  if (socketState.offline || currentScenario().refuseConnections) {
    refuse(client);
    return;
  }

  const io = toSocketIo(connection);
  const token = client.url.searchParams.get('token');
  const lookup = lookupSession(token);
  const userId = lookup.status === 'valid' ? lookup.user.id : null;
  const heartbeat = setInterval(() => client.send('2'), HEARTBEAT_INTERVAL_MS);

  socketRegistry.add({
    id: client.id,
    userId,
    token: userId ? token : null,
    emit: (type, payload) => io.client.emit(type, payload),
    close: (code, reason) => {
      clearInterval(heartbeat);
      client.close(code, reason);
    },
  });

  client.addEventListener('close', () => {
    clearInterval(heartbeat);
    socketRegistry.remove(client.id);
  });
});
