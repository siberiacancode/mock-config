import type { WebSocketServer } from 'ws';

import type {
  CloseWsRequestArtifact,
  ConnectionWsRequestArtifact,
  ErrorWsRequestArtifact,
  GraphqlTransportWsRequestArtifact,
  Interceptor,
  RawWsRequestArtifact,
  WsEventContext,
  WsRequestArtifact,
  WsSocket
} from '@/utils/types';

import { isPathWithinBaseUrl, sleep, trimTrailingSlashes } from '@/utils/helpers';

import {
  createWsCloseHandler,
  createWsErrorHandler,
  createWsMessageHandler,
  createWsOpenHandler
} from './handlers';
import { broadcastWsData, sendWsData } from './helpers';

interface CreateWsRouteParams {
  server: WebSocketServer;
  serverInterceptors?: Interceptor[];
  wsRequestArtifacts: WsRequestArtifact[];
}

export const createWsRoute = ({
  server,
  wsRequestArtifacts,
  serverInterceptors = []
}: CreateWsRouteParams) => {
  let eventId = 0;
  const createWsEventContext = (): WsEventContext => {
    eventId += 1;
    return { id: eventId, timestamp: Date.now() };
  };

  return server.on('connection', async (rawSocket, handshake) => {
    const socket = rawSocket as WsSocket;

    const context = {
      handshake,
      socket,
      createWsEventContext,
      serverInterceptors,
      broadcast: (data: unknown) => broadcastWsData(server, data),
      send: (data: unknown) => sendWsData(socket, data),
      setDelay: async (delay: number) => {
        await sleep(delay);
      }
    };

    const requestPathname = trimTrailingSlashes(handshake.url!.split('?')[0]);

    const {
      connectionArtifacts,
      graphqlTransportWsArtifacts,
      rawArtifacts,
      closeArtifacts,
      errorArtifacts
    } = wsRequestArtifacts.reduce(
      (acc, artifact) => {
        if (!isPathWithinBaseUrl(requestPathname, artifact.baseUrl)) return acc;

        if (artifact.type === 'connection') acc.connectionArtifacts.push(artifact);
        if (artifact.type === 'graphql-ws') acc.graphqlTransportWsArtifacts.push(artifact);
        if (artifact.type === 'raw') acc.rawArtifacts.push(artifact);
        if (artifact.type === 'close') acc.closeArtifacts.push(artifact);
        if (artifact.type === 'error') acc.errorArtifacts.push(artifact);

        return acc;
      },
      {
        connectionArtifacts: [] as ConnectionWsRequestArtifact[],
        graphqlTransportWsArtifacts: [] as GraphqlTransportWsRequestArtifact[],
        rawArtifacts: [] as RawWsRequestArtifact[],
        closeArtifacts: [] as CloseWsRequestArtifact[],
        errorArtifacts: [] as ErrorWsRequestArtifact[]
      }
    );

    // ✅ important:
    // listeners are attached right away so no early frame is lost, but every event waits for the
    // connection handler — otherwise a slow connection reply lands after a message or close reply.
    // a failed connection handler still surfaces below, it just does not block the events after it
    const openPromise = createWsOpenHandler({ ...context, artifacts: connectionArtifacts })();
    const opened = openPromise.catch(() => {});
    const afterOpen =
      <Args extends unknown[]>(handler: (...args: Args) => Promise<void>) =>
      async (...args: Args) => {
        await opened;
        await handler(...args);
      };

    socket.on(
      'message',
      afterOpen(
        createWsMessageHandler({
          ...context,
          completedSubscriptionIds: new Set<string>(),
          graphqlTransportWsArtifacts,
          rawArtifacts,
          requestPathname
        })
      )
    );

    socket.on('close', afterOpen(createWsCloseHandler({ ...context, artifacts: closeArtifacts })));

    socket.on('error', afterOpen(createWsErrorHandler({ ...context, artifacts: errorArtifacts })));

    await openPromise;
  });
};
