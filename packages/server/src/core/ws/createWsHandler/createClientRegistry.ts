import type { Broadcast, WsTransport } from '@/utils/types';

import { serializeMessage } from './serializeMessage';

export const createClientRegistry = () => {
  const clients = new Set<WsTransport>();

  const broadcast: Broadcast = (data) => {
    const message = serializeMessage(data);
    if (message === undefined) return;

    for (const client of clients) {
      try {
        client.send(message);
      } catch {
        // ✅ important: A broken transport must not interrupt delivery to other clients.
      }
    }
  };

  return {
    add: (client: WsTransport) => clients.add(client),
    remove: (client: WsTransport) => clients.delete(client),
    broadcast
  };
};
