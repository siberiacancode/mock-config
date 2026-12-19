import type { IncomingMessage, OutgoingHttpHeaders } from 'node:http';

import { Readable } from 'node:stream';

export const toFetchHeaders = (values: OutgoingHttpHeaders) => {
  const headers = new Headers();

  for (const [name, value] of Object.entries(values)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(name, item);
      }
    } else if (value !== undefined) {
      headers.set(name, String(value));
    }
  }

  return headers;
};

export const toFetchRequest = (request: IncomingMessage, signal?: AbortSignal) => {
  const headers = toFetchHeaders(request.headers);
  const url = `http://${request.headers.host ?? 'localhost'}${request.url}`;
  const hasBody = headers.has('transfer-encoding') || Number(headers.get('content-length')) > 0;
  const methodAllowsBody = request.method !== 'GET' && request.method !== 'HEAD';

  return new Request(url, {
    method: request.method,
    headers,
    signal,
    ...(methodAllowsBody &&
      hasBody && {
        body: Readable.toWeb(request) as ReadableStream<Uint8Array>,
        // ✅ important: Node's Fetch implementation requires duplex for streaming request bodies.
        duplex: 'half'
      })
  });
};
