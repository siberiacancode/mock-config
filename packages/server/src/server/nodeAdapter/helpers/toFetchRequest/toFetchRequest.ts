import type { IncomingMessage, OutgoingHttpHeaders } from 'node:http';

import { Duplex, Readable } from 'node:stream';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';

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

const createDecoder = (encoding?: string) => {
  if (encoding === 'gzip') return createGunzip();
  if (encoding === 'deflate') return createInflate();
  if (encoding === 'br') return createBrotliDecompress();
};

const readBody = (request: IncomingMessage, headers: Headers) => {
  const body = Readable.toWeb(request) as ReadableStream<Uint8Array>;
  const decoder = createDecoder(headers.get('content-encoding')?.toLowerCase());
  if (!decoder) return body;

  headers.delete('content-encoding');
  headers.delete('content-length');
  return body.pipeThrough(Duplex.toWeb(decoder) as ReadableWritablePair<Uint8Array, Uint8Array>);
};

export const toFetchRequest = (request: IncomingMessage, signal?: AbortSignal) => {
  const headers = toFetchHeaders(request.headers);
  const url = `http://${request.headers.host ?? 'localhost'}${request.url}`;
  const init = { method: request.method, headers, signal };

  const hasBody = headers.has('transfer-encoding') || Number(headers.get('content-length')) > 0;
  const allowsBody = request.method !== 'GET' && request.method !== 'HEAD';
  if (!hasBody || !allowsBody) return new Request(url, init);

  const body = readBody(request, headers);

  // ✅ important: Node's Fetch implementation requires duplex for streaming request bodies.
  const streaming = { ...init, body, duplex: 'half' as const };
  return new Request(url, streaming);
};
