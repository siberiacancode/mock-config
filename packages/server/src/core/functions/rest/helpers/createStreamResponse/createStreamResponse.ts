import type { MaybePromise } from '@/utils/types';

import { STATUSES_WITHOUT_BODY } from '@/utils/constants';

import { formatSsePayload } from '../formatSsePayload/formatSsePayload';

const SSE_HEADERS = {
  'Cache-Control': 'no-cache',
  'Content-Type': 'text/event-stream'
};

export interface RestSseClient<Message extends string> {
  close: () => void;
  send: (data: Message, meta?: Parameters<typeof formatSsePayload>[1]) => void;
}

export const createStreamResponse = <Message extends string>(
  signal: AbortSignal,
  handler: (client: RestSseClient<Message>) => MaybePromise<void>,
  status = 200
) => {
  if (STATUSES_WITHOUT_BODY.includes(status)) {
    return new Response(null, { status });
  }

  const encoder = new TextEncoder();
  let closed = false;
  let cleanup = () => {};

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const close = () => {
        if (closed) return;

        cleanup();
        controller.close();
      };

      cleanup = () => {
        closed = true;
        signal.removeEventListener('abort', close);
      };

      if (signal.aborted) {
        close();
        return;
      }

      signal.addEventListener('abort', close, { once: true });

      const client: RestSseClient<Message> = {
        close,
        send(message, meta) {
          if (closed) return;

          controller.enqueue(encoder.encode(formatSsePayload(message, meta)));
        }
      };

      // ✅ important: Awaiting the handler in start would hold back events until it finishes.
      const run = async () => {
        try {
          await handler(client);
        } catch (error) {
          if (closed) return;

          cleanup();
          controller.error(error);
        }
      };

      void run();
    },

    cancel() {
      cleanup();
    }
  });

  return new Response(body, {
    status,
    headers: SSE_HEADERS
  });
};
