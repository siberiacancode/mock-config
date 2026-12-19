import { once } from 'node:events';
import { describe, expect, it } from 'vitest';

import { createMockServer, mock, rest } from '../../index';
import { nodeAdapter } from './nodeAdapter';

describe('streaming over HTTP', () => {
  it.each(['sse', 'stream'] as const)(
    'Should flush rest.%s events before closing and abort on disconnect',
    async (method) => {
      const allowFirstMessage = Promise.withResolvers<void>();
      const allowSecondMessage = Promise.withResolvers<void>();
      const disconnected = Promise.withResolvers<void>();

      const handler: Parameters<typeof rest.sse>[1] = async ({ request, client }) => {
        request.signal.addEventListener('abort', () => disconnected.resolve());

        await allowFirstMessage.promise;
        client.send('one');

        await allowSecondMessage.promise;
        client.send('two');
      };

      const config =
        method === 'sse' ? rest.sse('/events', handler) : rest.stream('/events', handler);

      const server = nodeAdapter(createMockServer(mock({ configs: [config] })));
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');

      try {
        const address = server.address();

        if (!address || typeof address === 'string') {
          throw new Error('Expected TCP address');
        }

        const response = await fetch(`http://127.0.0.1:${address.port}/events`, {
          method: method === 'sse' ? 'GET' : 'POST'
        });
        const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();

        allowFirstMessage.resolve();
        const firstChunk = await reader.read();

        expect(firstChunk.value).toBe('data: one\n\n');

        allowSecondMessage.resolve();
        const secondChunk = await reader.read();

        expect(secondChunk.value).toBe('data: two\n\n');

        await reader.cancel();
        await disconnected.promise;
      } finally {
        server.close();
        server.closeAllConnections();
      }
    }
  );
});
