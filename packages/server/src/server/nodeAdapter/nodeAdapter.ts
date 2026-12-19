import type { IncomingMessage } from 'node:http';

import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';

import type { MockServerEngine } from '@/utils/types';

import { WS_CLOSE_CODE } from '@/utils/constants';

import { createFileReader, statFile, toFetchRequest, writeNodeResponse } from './helpers';

export const nodeAdapter = (engine: MockServerEngine) => {
  const server = createServer(async (request, response) => {
    const controller = new AbortController();
    response.once('close', () => {
      if (!response.writableFinished) controller.abort();
    });

    try {
      const result = await engine.handleRequest(toFetchRequest(request, controller.signal), {
        readFile: createFileReader(controller.signal),
        statFile
      });
      await writeNodeResponse(result, response);
    } catch {
      if (controller.signal.aborted) return;
      if (response.headersSent) return response.destroy();

      response.writeHead(500).end();
    }
  });

  const selectedProtocols = new WeakMap<IncomingMessage, string>();
  const ws = new WebSocketServer({
    noServer: true,
    handleProtocols: (_, request) => selectedProtocols.get(request) || false
  });
  server.on('upgrade', (request, socket, head) => {
    let handshake: Request;
    try {
      handshake = toFetchRequest(request);
    } catch {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
      return;
    }

    const protocol = engine.selectProtocol(handshake);
    if (protocol === null) {
      socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      return;
    }

    selectedProtocols.set(request, protocol);
    ws.handleUpgrade(request, socket, head, (client) => {
      const events = engine.handleConnection(handshake, {
        protocol: client.protocol,
        send(message) {
          if (client.readyState === WebSocket.OPEN) client.send(message);
        },
        close: (code, reason) => client.close(code, reason)
      });

      const closeOnError = () => client.close(WS_CLOSE_CODE.INTERNAL_ERROR);

      client.binaryType = 'arraybuffer';
      client.on('message', (data) => {
        const message = data instanceof ArrayBuffer ? new Uint8Array(data) : data.toString();

        events.onMessage(message).catch(closeOnError);
      });

      client.on('close', (code, reason) => {
        events.onClose(code, reason.toString()).catch(closeOnError);
      });

      client.on('error', (error) => {
        events.onError(error).catch(closeOnError);
      });
    });
  });

  return Object.assign(server, {
    destroy() {
      return new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
        // ✅ important: Node leaves upgraded sockets open when closing HTTP connections.
        for (const client of ws.clients) client.terminate();
      });
    }
  });
};
