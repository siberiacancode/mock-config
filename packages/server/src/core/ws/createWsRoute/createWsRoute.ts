import type { WebSocketServer } from 'ws';

import type {
  GraphqlTransportWsRequestArtifact,
  Interceptor,
  MockServerEngine,
  WsConnection,
  WsFrameText
} from '@/utils/types';

import { callWsRequestInterceptors } from '@/core/interceptors';
import { getGraphqlTransportWsInput, sleep, trimTrailingSlashes } from '@/utils/helpers';

import { toFetchRequest } from '../../../server/nodeAdapter/helpers';
import {
  GRAPHQL_TRANSPORT_WS_META,
  handleGraphqlTransportWsMessage
} from './handlers/createWsMessageHandler/flows/handleGraphqlTransportWsMessage/handleGraphqlTransportWsMessage';

interface CreateWsRouteParams {
  engine: MockServerEngine;
  server: WebSocketServer;
  serverInterceptors?: Interceptor[];
  wsRequestArtifacts: GraphqlTransportWsRequestArtifact[];
}

export const createWsRoute = ({
  engine,
  server,
  wsRequestArtifacts,
  serverInterceptors = []
}: CreateWsRouteParams) => {
  let eventId = 0;

  return server.on('connection', (socket, handshake) => {
    const completedSubscriptionIds = new Set<string>();
    const request = toFetchRequest(handshake);
    const events = engine.handleConnection(request, socket);
    socket.on('close', (code, reason) => events.onClose(code, reason.toString()));
    socket.on('error', events.onError);
    const requestPathname = trimTrailingSlashes(new URL(request.url).pathname);

    socket.on('message', async (data, isBinary) => {
      if (isBinary) return;

      const raw = data.toString();
      const input = getGraphqlTransportWsInput(raw);
      if (!input) return events.onMessage(raw);

      const frame: WsFrameText = { isBinary: false, raw };
      const params = {
        event: { id: ++eventId, timestamp: Date.now() },
        connection: socket as typeof socket & WsConnection,
        request,
        cookies: handshake.cookies,
        queries: handshake.queries,
        broadcast: handshake.context.broadcast,
        setDelay: sleep,
        frame
      };

      await callWsRequestInterceptors(
        { ...params, meta: GRAPHQL_TRANSPORT_WS_META },
        serverInterceptors
      );
      await handleGraphqlTransportWsMessage({
        ...params,
        serverInterceptors,
        completedSubscriptionIds,
        artifacts: wsRequestArtifacts,
        requestPathname,
        input,
        raw
      });
    });
  });
};
