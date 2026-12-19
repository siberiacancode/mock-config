import { createServer } from 'node:http';

import type { MockServerEngine } from '@/utils/types';

import { readFile, toFetchRequest, writeNodeResponse } from './helpers';

export const nodeAdapter = (engine: MockServerEngine) =>
  createServer(async (request, response) => {
    const controller = new AbortController();
    response.once('close', () => {
      if (!response.writableFinished) controller.abort();
    });

    try {
      const result = await engine.handleRequest(toFetchRequest(request, controller.signal), {
        readFile
      });
      await writeNodeResponse(result, response);
    } catch {
      if (controller.signal.aborted) return;
      if (response.headersSent) return response.destroy();

      response.writeHead(500).end();
    }
  });
