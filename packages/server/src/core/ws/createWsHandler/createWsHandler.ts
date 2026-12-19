import { parseCookie } from 'cookie';

import type {
  Broadcast,
  Data,
  GraphqlTransportWsMessage,
  Interceptor,
  MaybePromise,
  MockServerEngine,
  WsArtifacts,
  WsConnection,
  WsConnectionParams,
  WsInterceptorMeta,
  WsRequestConfig,
  WsRequestInterceptorHandlerParams,
  WsTransport
} from '@/utils/types';

import { callWsRequestInterceptors, callWsResponseInterceptors } from '@/core/interceptors';
import { WS_CLOSE_CODE } from '@/utils/constants';
import {
  collectFields,
  getGraphqlTransportWsInput,
  isPathWithinBaseUrl,
  sleep,
  trimTrailingSlashes
} from '@/utils/helpers';

import {
  createWsFrame,
  isCloseRequestMatched,
  isConnectionRequestMatched,
  isErrorRequestMatched,
  isRawRequestMatched
} from '../createWsRoute/helpers';
import { handleGraphqlTransportWsMessage } from './handleGraphqlTransportWsMessage';
import { serializeMessage } from './serializeMessage';

const GRAPHQL_TRANSPORT_WS = 'graphql-transport-ws';

type WsRoute = WsArtifacts[WsRequestConfig['type']][number];

interface DispatchParams<Route extends WsRoute> {
  meta: WsInterceptorMeta;
  params: WsRequestInterceptorHandlerParams;
  callRoute: (route: Route) => MaybePromise<Data>;
  findRoute: () => Route | undefined;
}

export const createWsHandler = (artifacts: WsArtifacts, serverInterceptors: Interceptor[] = []) => {
  const broadcastClients = new Set<WsTransport>();
  let connectionId = 0;
  let eventId = 0;

  const broadcast: Broadcast = (data) => {
    const message = serializeMessage(data);
    if (message === undefined) return;

    for (const client of broadcastClients) {
      try {
        client.send(message);
      } catch {
        // ✅ important: A broken transport must not interrupt delivery to other clients.
      }
    }
  };

  const handleConnection: MockServerEngine['handleConnection'] = (request, transport) => {
    const controller = new AbortController();
    const { signal } = controller;
    const activeSubscriptions = new Map<string, symbol>();

    const cleanupConnection = () => {
      broadcastClients.delete(transport);
      activeSubscriptions.clear();
      controller.abort();
    };

    const connection: WsConnection = {
      id: ++connectionId,
      timestamp: Date.now(),
      context: {},
      send(data) {
        if (signal.aborted) return;
        const message = serializeMessage(data);
        if (message !== undefined) transport.send(message);
      },
      close(code, reason) {
        if (signal.aborted) return;
        cleanupConnection();
        transport.close(code, reason);
      }
    };

    const url = new URL(request.url);
    const cookies = parseCookie(request.headers.get('cookie') ?? '');
    const queries = collectFields(url.searchParams);
    const headers = Object.fromEntries(request.headers);

    const path = trimTrailingSlashes(url.pathname);
    const protocol = request.headers.get('sec-websocket-protocol')?.split(',')[0].trim();
    const usesGraphQLProtocol = protocol === GRAPHQL_TRANSPORT_WS;
    const subscriptions = artifacts.subscriptions.filter(({ baseUrl }) => baseUrl === path);
    const supportsSubscriptions = subscriptions.length > 0 && (!protocol || usesGraphQLProtocol);

    const matchesPath = ({ baseUrl }: { baseUrl: string }) =>
      isPathWithinBaseUrl(url.pathname, baseUrl);
    const routes = {
      connection: artifacts.connection.filter(matchesPath),
      message: artifacts.message.filter(matchesPath),
      close: artifacts.close.filter(matchesPath),
      error: artifacts.error.filter(matchesPath)
    };

    const createEventParams = (): WsConnectionParams => ({
      connection,
      request,
      cookies,
      queries,
      broadcast,
      setDelay: sleep,
      event: { id: ++eventId, timestamp: Date.now() }
    });

    const sendResponse = async (response: Data, delay?: number) => {
      if (delay) {
        try {
          await sleep(delay, signal);
        } catch (error) {
          if (signal.aborted) return;
          throw error;
        }
      }

      connection.send(response);
    };

    const dispatch = async <Route extends WsRoute>({
      meta,
      params,
      findRoute,
      callRoute
    }: DispatchParams<Route>) => {
      const input = { ...params, meta };
      await callWsRequestInterceptors(input, serverInterceptors);

      const route = findRoute();
      if (!route) return;

      const { componentInterceptors = [] } = route;
      await callWsRequestInterceptors(input, componentInterceptors);

      const data = await callRoute(route);
      const response = await callWsResponseInterceptors(
        { ...input, data },
        { componentInterceptors, serverInterceptors }
      );

      if (route.type === 'connection' || route.type === 'message') {
        return sendResponse(response, route.settings?.delay);
      }
    };

    const dispatchRawMessage = (message: string | Uint8Array, params: WsConnectionParams) => {
      const frame = createWsFrame(message);

      return dispatch({
        meta: { type: 'ws', event: 'message', messageType: 'raw' },
        params: { ...params, frame },
        findRoute: () => routes.message.find(({ match }) => isRawRequestMatched(frame, match)),
        callRoute: (route) => route.data({ ...params, ...frame })
      });
    };

    const dispatchGraphQLMessage = (
      raw: string,
      input: GraphqlTransportWsMessage,
      params: WsConnectionParams
    ) => {
      if (signal.aborted) return;

      // ✅ important: Clients can start GraphQL without negotiating a WebSocket subprotocol.
      broadcastClients.delete(transport);

      return handleGraphqlTransportWsMessage({
        activeSubscriptions,
        artifacts: subscriptions,
        headers,
        input,
        params,
        path,
        raw,
        serverInterceptors,
        signal
      });
    };

    const dispatchError = (error: Error) => {
      const params = { ...createEventParams(), error };

      return dispatch({
        meta: { type: 'ws', event: 'error' },
        params,
        findRoute: () => routes.error.find(({ match }) => isErrorRequestMatched(error, match)),
        callRoute: (route) => route.data(params)
      });
    };

    if (!usesGraphQLProtocol) broadcastClients.add(transport);

    const openParams = createEventParams();
    const opened = dispatch({
      meta: { type: 'ws', event: 'open' },
      params: openParams,
      findRoute: () =>
        routes.connection.find(({ match }) =>
          isConnectionRequestMatched({ cookies, queries, headers }, match)
        ),
      callRoute: (route) => route.data(openParams)
    }).catch((cause: unknown) => {
      // ✅ important: A failed open must release queued events even if the error handler is slow.
      const error = cause instanceof Error ? cause : new Error(String(cause));
      void dispatchError(error).catch(() => connection.close(WS_CLOSE_CODE.INTERNAL_ERROR));
    });

    return {
      async onMessage(message) {
        await opened;

        const params = createEventParams();

        if (supportsSubscriptions && typeof message === 'string') {
          const input = getGraphqlTransportWsInput(message);
          if (input) return dispatchGraphQLMessage(message, input, params);
        }

        if (supportsSubscriptions && usesGraphQLProtocol) return;
        return dispatchRawMessage(message, params);
      },

      async onClose(code, reason) {
        // ✅ important: Stop broadcasts to this client even while the open handler is pending.
        cleanupConnection();
        await opened;

        const params = { ...createEventParams(), code, reason };

        await dispatch({
          meta: { type: 'ws', event: 'close' },
          params,
          findRoute: () => routes.close.find(({ match }) => isCloseRequestMatched(params, match)),
          callRoute: (route) => route.data(params)
        });
      },

      async onError(error) {
        await opened;
        await dispatchError(error);
      }
    };
  };

  return { handleConnection, broadcast };
};
