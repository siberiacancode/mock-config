import type { ServerResponse } from 'node:http';

import { pipeline } from 'node:stream/promises';

export const writeNodeResponse = async (result: Response, response: ServerResponse) => {
  response.statusCode = result.status;
  if (result.statusText) response.statusMessage = result.statusText;

  for (const [name, value] of result.headers) {
    if (name !== 'set-cookie') response.setHeader(name, value);
  }

  // ✅ important: Set-Cookie must be sent as separate headers, one per cookie.
  const cookies = result.headers.getSetCookie();
  if (cookies.length) response.setHeader('Set-Cookie', cookies);

  if (!result.body) {
    response.end();
    return;
  }

  // ✅ important: Flush headers immediately so streaming responses open before the first chunk arrives.
  response.flushHeaders();
  await pipeline(result.body, response);
};
