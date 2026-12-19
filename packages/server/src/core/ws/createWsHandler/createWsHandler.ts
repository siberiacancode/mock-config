import { parseCookie } from 'cookie';

import type {
  Data,
  Interceptor,
  MaybePromise,
  MockServerEngine,
  WsArtifacts,
  WsConnection,
  WsConnectionParams,
  WsInterceptorMeta,
  WsRequestConfig,
  WsRequestInterceptorHandlerParams
} from '@/utils/types';

import { callWsRequestInterceptors, callWsResponseInterceptors } from '@/core/interceptors';
import { WS_CLOSE_CODE } from '@/utils/constants';
import { getGraphqlTransportWsInput, parseQueries, sleep } from '@/utils/helpers';

import {
  createWsFrame,
  isCloseRequestMatched,
  isConnectionRequestMatched,
  isErrorRequestMatched,
  isRawRequestMatched
} from '../createWsRoute/helpers';
import { createClientRegistry } from './createClientRegistry';
import { handleGraphqlTransportWsMessage } from './handleGraphqlTransportWsMessage';
import { GRAPHQL_TRANSPORT_WS, matchWsRoutes } from './matchWsRoutes';
import { serializeMessage } from './serializeMessage';

type WsRoute = WsArtifacts[WsRequestConfig['type']][number];

interface DispatchParams<Route extends WsRoute> {
  meta: WsInterceptorMeta;
  params: WsRequestInterceptorHandlerParams;
  callRoute: (route: Route) => MaybePromise<Data>;
  findRoute: () => Route | undefined;
}

export const createWsHandler = (artifacts: WsArtifacts, serverInterceptors: Interceptor[] = []) => {
  const clients = createClientRegistry();
  const { broadcast } = clients;
  let connectionId = 0;
  let eventId = 0;

  const handleConnection: MockServerEngine['handleConnection'] = (request, transport) => {
    const controller = new AbortController();
    const { signal } = controller;
    const activeSubscriptions = new Map<string, symbol>();

    const cleanupConnection = () => {
      clients.remove(transport);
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
    const matches = matchWsRoutes(artifacts, url.pathname);
    const protocol = transport.protocol ?? matches.selectProtocol(request);

    if (protocol === null || !matches.supportsProtocol(protocol)) {
      connection.close(WS_CLOSE_CODE.SUBPROTOCOL_NOT_ACCEPTABLE, 'Subprotocol not acceptable');
      return {
        async onMessage() {},
        async onClose() {},
        async onError() {}
      };
    }

    const cookies = parseCookie(request.headers.get('cookie') ?? '');
    const queries = parseQueries(url.search);
    const headers = Object.fromEntries(request.headers);

    const usesGraphQLProtocol = protocol === GRAPHQL_TRANSPORT_WS;
    const routes = usesGraphQLProtocol ? undefined : matches.raw;
    if (routes) clients.add(transport);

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
        findRoute: () => routes?.message.find(({ match }) => isRawRequestMatched(frame, match)),
        callRoute: (route) => route.data({ ...params, ...frame })
      });
    };

    const dispatchGraphQLMessage = (raw: string | Uint8Array, params: WsConnectionParams) => {
      if (signal.aborted || typeof raw !== 'string') return;

      const input = getGraphqlTransportWsInput(raw);
      if (!input) return;

      return handleGraphqlTransportWsMessage({
        activeSubscriptions,
        artifacts: matches.subscriptions,
        headers,
        input,
        params,
        path: matches.path,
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
        findRoute: () => routes?.error.find(({ match }) => isErrorRequestMatched(error, match)),
        callRoute: (route) => route.data(params)
      });
    };

    const dispatchMessage = usesGraphQLProtocol ? dispatchGraphQLMessage : dispatchRawMessage;

    const openParams = createEventParams();
    const opened = dispatch({
      meta: { type: 'ws', event: 'open' },
      params: openParams,
      findRoute: () =>
        routes?.connection.find(({ match }) =>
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

        return dispatchMessage(message, createEventParams());
      },

      async onClose(code, reason) {
        // ✅ important: Stop broadcasts to this client even while the open handler is pending.
        cleanupConnection();
        await opened;

        const params = { ...createEventParams(), code, reason };

        await dispatch({
          meta: { type: 'ws', event: 'close' },
          params,
          findRoute: () => routes?.close.find(({ match }) => isCloseRequestMatched(params, match)),
          callRoute: (route) => route.data(params)
        });
      },

      async onError(error) {
        await opened;
        await dispatchError(error);
      }
    };
  };

  return {
    handleConnection,
    broadcast,
    selectProtocol(request: Request) {
      const { pathname } = new URL(request.url);
      return matchWsRoutes(artifacts, pathname).selectProtocol(request);
    }
  };
};
