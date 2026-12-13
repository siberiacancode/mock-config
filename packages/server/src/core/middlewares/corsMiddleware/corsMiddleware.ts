import type { Express } from 'express';

import type { Cors } from '@/utils/types';

import { asyncHandler } from '@/utils/helpers';

import { toFetchHeaders } from '../../../server/nodeAdapter/helpers';
import { resolveCors } from '../../cors';

export const corsMiddleware = (server: Express, cors?: Cors) => {
  server.use(
    asyncHandler(async (request, response, next) => {
      // ✅ important: body parsers have already consumed the stream, and CORS does not need the body.
      const fetchRequest = new Request(
        `${request.protocol}://${request.get('host')}${request.originalUrl}`,
        {
          method: request.method,
          headers: toFetchHeaders(request.headers)
        }
      );
      const result = await resolveCors(fetchRequest, cors);
      if (!result) return next();

      for (const [name, value] of result.headers) response.setHeader(name, value);
      if (result.preflight) return response.sendStatus(204);

      return next();
    })
  );
};
