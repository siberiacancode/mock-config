import { cancelResponseBody } from './response';

export const contentTag = async (bytes: Uint8Array<ArrayBuffer>) => {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = String.fromCharCode(...new Uint8Array(digest));
  return `"${btoa(hash)}"`;
};

export const matchesTag = (request: Request, tag: string) => {
  const condition = request.headers.get('if-none-match');
  if (!condition) return false;

  const current = tag.replace(/^W\//, '');
  return condition.split(',').some((item) => {
    const candidate = item.trim();
    return candidate === '*' || candidate.replace(/^W\//, '') === current;
  });
};

export const notModified = (headers: Headers) => {
  const result = new Response(null, { status: 304, headers });
  result.headers.delete('content-length');
  result.headers.delete('content-type');
  result.headers.delete('content-encoding');
  return result;
};

export const isJsonResponse = (response: Response) => {
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  return type === 'application/json' || type?.endsWith('+json');
};

// ✅ important:
// Fetch exposes both Response.json() and live streams as ReadableStream.
// Only hash JSON that is already available in one chunk. Never wait for a live producer.
const readBufferedJson = async (response: Response) => {
  const reader = response.clone().body!.getReader();
  const nextTurn = Promise.withResolvers<void>();
  const timer = setTimeout(nextTurn.resolve, 0);

  try {
    const reads = Promise.all([reader.read(), reader.read()]);
    const chunks = await Promise.race([reads, nextTurn.promise]);
    if (!chunks) return;

    const [first, second] = chunks;
    if (second.done) return first.value;
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => {});
  }
};

export const cacheJsonResponse = async (request: Request, response: Response) => {
  if (request.method !== 'GET' || response.status !== 200 || !response.body) return response;
  if (!isJsonResponse(response)) return response;

  let tag = response.headers.get('etag');
  if (!tag) {
    const bytes = await readBufferedJson(response);
    if (!bytes) return response;

    tag = await contentTag(bytes);
    response = new Response(response.body, response);
    response.headers.set('ETag', tag);
  }

  if (!matchesTag(request, tag)) return response;

  cancelResponseBody(response);
  return notModified(response.headers);
};
