import type { ExecutionResult, GraphQLError } from 'graphql';

import type { GraphQLIdentifier, GraphQLTransportWsOperationType } from './graphql';
import type { VariablesMatch } from './match';
import type { MaybePromise } from './utils';
import type { PlainObject } from './values';
import type { WsConnectionParams } from './ws';

export type GraphqlTransportWsOperationId = string;
export type GraphqlTransportWsMessagePayload = Record<string, unknown> | null;

export interface GraphqlTransportWsConnectionInitMessage {
  payload?: GraphqlTransportWsMessagePayload;
  type: 'connection_init';
}

export interface GraphqlTransportWsConnectionAckMessage {
  payload?: GraphqlTransportWsMessagePayload;
  type: 'connection_ack';
}

export interface GraphqlTransportWsPingMessage {
  payload?: GraphqlTransportWsMessagePayload;
  type: 'ping';
}

export interface GraphqlTransportWsPongMessage {
  payload?: GraphqlTransportWsMessagePayload;
  type: 'pong';
}

export interface GraphqlTransportWsSubscribeMessage {
  id: GraphqlTransportWsOperationId;
  payload: {
    query: string;
    operationName?: string | null;
    variables?: PlainObject | null;
    extensions?: PlainObject | null;
  };
  type: 'subscribe';
}

export type GraphqlTransportWsExecutionResult = ExecutionResult<
  Record<string, unknown>,
  PlainObject
>;

export interface GraphqlTransportWsNextMessage {
  id: GraphqlTransportWsOperationId;
  payload: GraphqlTransportWsExecutionResult;
  type: 'next';
}

export interface GraphqlTransportWsErrorMessage {
  id: GraphqlTransportWsOperationId;
  payload: ReadonlyArray<GraphQLError>;
  type: 'error';
}

export interface GraphqlTransportWsCompleteMessage {
  id: GraphqlTransportWsOperationId;
  type: 'complete';
}

export type GraphqlTransportWsMessage =
  | GraphqlTransportWsCompleteMessage
  | GraphqlTransportWsConnectionInitMessage
  | GraphqlTransportWsPingMessage
  | GraphqlTransportWsPongMessage
  | GraphqlTransportWsSubscribeMessage;

export interface GraphqlTransportWsMatch {
  variables?: VariablesMatch;
}

export interface GraphqlTransportWsParams extends WsConnectionParams {
  eventName?: string;
  match: GraphqlTransportWsMatch;
  operationName?: string;
  query: string;
  raw: string;
  variables: PlainObject;
  complete: () => void;
  next: (payload: GraphqlTransportWsExecutionResult) => void;
}

export type GraphqlTransportWsDataResponse<Result = GraphqlTransportWsExecutionResult> =
  | ((params: GraphqlTransportWsParams) => MaybePromise<Result | void>)
  | Result;

export interface GraphqlTransportWsSettings {
  readonly delay?: number;
}

export interface GraphqlTransportWsRequestConfig {
  data: GraphqlTransportWsDataResponse;
  identifier: GraphQLIdentifier;
  kind: 'graphql-subscription';
  match?: GraphqlTransportWsMatch;
  operationType: GraphQLTransportWsOperationType;
  settings?: GraphqlTransportWsSettings;
}
