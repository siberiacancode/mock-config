import type {
  GraphqlTransportWsExecutionResult,
  GraphqlTransportWsMessage,
  GraphqlTransportWsRequestArtifact,
  Interceptor,
  MaybePromise,
  WsConnectionParams,
  WsInterceptorMeta
} from '@/utils/types';

import { findGraphQLRequestArtifact, isGraphQLRequestMatched } from '@/core/graphql';
import { callWsRequestInterceptors, callWsResponseInterceptors } from '@/core/interceptors';
import { WS_CLOSE_CODE } from '@/utils/constants';
import { parseGraphQLQuery, sleep } from '@/utils/helpers';

import { createWsFrame } from '../createWsRoute/helpers';

const GRAPHQL_TRANSPORT_WS_META: WsInterceptorMeta = {
  type: 'ws',
  event: 'message',
  messageType: 'graphql-ws'
};

interface SubscriptionMessageParams {
  activeSubscriptions: Map<string, symbol>;
  artifacts: GraphqlTransportWsRequestArtifact[];
  headers: Record<string, string>;
  input: GraphqlTransportWsMessage;
  params: WsConnectionParams;
  path: string;
  raw: string;
  serverInterceptors: Interceptor[];
  signal: AbortSignal;
}

export const handleGraphqlTransportWsMessage = async ({
  activeSubscriptions,
  artifacts,
  headers,
  input,
  params,
  path,
  raw,
  serverInterceptors,
  signal
}: SubscriptionMessageParams) => {
  const { connection, cookies, queries } = params;
  const interceptorParams = {
    ...params,
    meta: GRAPHQL_TRANSPORT_WS_META,
    frame: createWsFrame(raw)
  };

  if (input.type !== 'subscribe') {
    if (input.type === 'complete') activeSubscriptions.delete(input.id);
    await callWsRequestInterceptors(interceptorParams, serverInterceptors);

    if (input.type === 'connection_init') return connection.send({ type: 'connection_ack' });
    if (input.type === 'ping') return connection.send({ type: 'pong' });
    return;
  }

  // ✅ important: Register before awaiting interceptors so a client can cancel or reuse the ID immediately.
  const { id, payload } = input;
  const token = Symbol(id);
  activeSubscriptions.set(id, token);
  const isActive = () => activeSubscriptions.get(id) === token;

  // ✅ important: Server completion follows queued updates. Client cancellation discards them.
  let pending = Promise.resolve();
  let completed = false;

  try {
    await callWsRequestInterceptors(interceptorParams, serverInterceptors);
    if (!isActive()) return;

    const { query } = payload;
    const variables = payload.variables ?? undefined;
    const operation = parseGraphQLQuery(query, payload.operationName);
    if (operation?.operationType !== 'subscription') {
      activeSubscriptions.delete(id);
      return;
    }

    const artifact = findGraphQLRequestArtifact({
      artifacts,
      path,
      operation,
      matches: ({ match }) =>
        isGraphQLRequestMatched({ cookies, queries, headers, variables }, match)
    });
    if (!artifact) {
      activeSubscriptions.delete(id);
      return;
    }

    const { data, match = {}, settings, componentInterceptors = [] } = artifact;
    await callWsRequestInterceptors(interceptorParams, componentInterceptors);
    if (!isActive()) return;

    const enqueue = (send: () => MaybePromise<void>) => {
      pending = pending
        .then(() => {
          if (isActive()) return send();
        })
        .catch(() => {
          if (isActive()) connection.close(WS_CLOSE_CODE.INTERNAL_ERROR);
        });
    };
    const next = (payload: GraphqlTransportWsExecutionResult) => {
      if (completed || !isActive()) return;
      enqueue(async () => {
        const response = await callWsResponseInterceptors(
          { ...interceptorParams, data: payload },
          { componentInterceptors, serverInterceptors }
        );
        if (response === undefined || !isActive()) return;
        if (settings?.delay) await sleep(settings.delay, signal);
        if (isActive()) connection.send({ id, type: 'next', payload: response });
      });
    };
    const complete = () => {
      if (completed || !isActive()) return;
      completed = true;
      enqueue(() => {
        connection.send({ id, type: 'complete' });
        activeSubscriptions.delete(id);
      });
    };

    const result =
      typeof data === 'function'
        ? await data({
            ...params,
            match,
            query,
            raw,
            variables: variables ?? {},
            eventName: operation.eventName,
            operationName: operation.operationName,
            next,
            complete
          })
        : data;
    if (result !== undefined) next(result);
    await pending;
  } catch (error) {
    if (!isActive()) return;
    if (completed) return pending;
    activeSubscriptions.delete(id);
    throw error;
  }
};
