import type {
  GraphqlTransportWsExecutionResult,
  GraphqlTransportWsMessage,
  GraphqlTransportWsParams,
  GraphqlTransportWsRequestArtifact,
  Interceptor,
  WsConnectionParams,
  WsFrame,
  WsInterceptorMeta
} from '@/utils/types';

import { callWsRequestInterceptors, callWsResponseInterceptors } from '@/core/interceptors';
import { parseGraphQLQuery, sleep } from '@/utils/helpers';

import {
  isGraphqlTransportWsRequestMatched,
  matchGraphqlTransportWsRequestArtifacts,
  sendGraphqlTransportWsComplete,
  sendGraphqlTransportWsData
} from '../../../../helpers';

export const GRAPHQL_TRANSPORT_WS_META: WsInterceptorMeta = {
  type: 'ws',
  event: 'message',
  messageType: 'graphql-ws'
};

interface HandleGraphqlTransportWsMessageParams extends WsConnectionParams {
  artifacts: GraphqlTransportWsRequestArtifact[];
  completedSubscriptionIds: Set<string>;
  frame: WsFrame;
  input: GraphqlTransportWsMessage;
  raw: string;
  requestPathname: string;
  serverInterceptors: Interceptor[];
}

export const handleGraphqlTransportWsMessage = async ({
  completedSubscriptionIds,
  event,
  frame,
  artifacts,
  request: handshake,
  cookies,
  queries,
  input,
  raw,
  requestPathname,
  serverInterceptors,
  connection: socket,
  broadcast,
  setDelay
}: HandleGraphqlTransportWsMessageParams) => {
  if (input.type === 'connection_init') {
    socket.send(JSON.stringify({ type: 'connection_ack' }));
    return;
  }

  if (input.type === 'ping') {
    socket.send(JSON.stringify({ type: 'pong' }));
    return;
  }

  if (input.type === 'complete') {
    completedSubscriptionIds.add(input.id);
    return;
  }

  if (input.type === 'pong') return;

  const operationId = input.id;
  completedSubscriptionIds.delete(operationId);

  const query = parseGraphQLQuery(input.payload.query);
  if (!query) return;

  const matchedArtifact = matchGraphqlTransportWsRequestArtifacts({
    artifacts,
    meta: {
      path: requestPathname,
      eventName: query.eventName,
      query: input.payload.query,
      operationType: query.operationType,
      operationName: query.operationName
    }
  }).find(({ config }) =>
    isGraphqlTransportWsRequestMatched(input.payload.variables, config.entities)
  );

  if (!matchedArtifact) return;

  const interceptorParams = {
    event,
    meta: GRAPHQL_TRANSPORT_WS_META,
    frame,
    connection: socket,
    request: handshake,
    cookies,
    queries,
    broadcast,
    setDelay
  };
  await callWsRequestInterceptors(interceptorParams, matchedArtifact.componentInterceptors ?? []);

  const params: GraphqlTransportWsParams = {
    event,
    complete: () => {
      if (completedSubscriptionIds.has(operationId)) return;
      completedSubscriptionIds.add(operationId);
      sendGraphqlTransportWsComplete(socket, operationId);
    },
    entities: matchedArtifact.config.entities ?? {},
    eventName: query.eventName,
    handshake,
    next: (payload) => {
      if (completedSubscriptionIds.has(operationId)) return;
      sendGraphqlTransportWsData(socket, operationId, payload);
    },
    operationName: query.operationName,
    query: input.payload.query,
    raw,
    setDelay,
    socket,
    variables: input.payload.variables ?? {}
  };

  const resolvedData =
    typeof matchedArtifact.config.data === 'function'
      ? await matchedArtifact.config.data(params)
      : matchedArtifact.config.data;

  const data = await callWsResponseInterceptors(
    { ...interceptorParams, data: resolvedData },
    {
      componentInterceptors: matchedArtifact.componentInterceptors,
      serverInterceptors
    }
  );

  if (matchedArtifact.config.settings?.delay) {
    await sleep(matchedArtifact.config.settings.delay);
  }

  if (completedSubscriptionIds.has(operationId)) return;

  sendGraphqlTransportWsData(socket, operationId, data as GraphqlTransportWsExecutionResult);
};
