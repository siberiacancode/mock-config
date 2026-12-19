import type { FormattedExecutionResult } from 'graphql';

import type { GRAPHQL_POLLING_CONFIG } from '@/utils/constants';

import type { Interceptor } from './interceptors';
import type { PropertyMatch, QueryMatch, VariablesMatch } from './match';
import type { HttpParams } from './shared';
import type { MaybePromise } from './utils';
import type { PlainObject, Query } from './values';

export type GraphQLOperationType = 'mutation' | 'query';
export type GraphQLTransportWsOperationType = 'subscription';

interface GraphQLConditions {
  cookies: PropertyMatch;
  headers: PropertyMatch;
  queries: QueryMatch;
  variables: VariablesMatch;
}

export type GraphQLMatchField = keyof GraphQLConditions;
export type GraphQLMatchCondition<Field extends GraphQLMatchField = GraphQLMatchField> =
  GraphQLConditions[Field];

export type GraphQLIdentifier = string | RegExp;

export type GraphQLMatch = Partial<GraphQLConditions>;

export interface GraphQLSettings {
  readonly delay?: number;
  readonly status?: number;
}

export type GraphQLExecutionResult<
  Data extends object = object,
  Extensions = PlainObject
> = FormattedExecutionResult<Data, Extensions>;

export interface GraphQLParams<
  Queries = Query,
  Body = PlainObject | undefined,
  Variables extends object = PlainObject
> extends HttpParams<Queries> {
  body: Body;
  match: GraphQLMatch;
  variables: Variables;
}

export type GraphQLDataResponseFunction<Params = GraphQLParams> = (
  params: Params
) => MaybePromise<Response>;

export type GraphQLDataResponseGenerator<Params = GraphQLParams> = (
  params: Params
) => Generator<MaybePromise<Response>, MaybePromise<Response>, Params>;

export interface GraphQLPollingObject<Params, Result> {
  readonly [GRAPHQL_POLLING_CONFIG]: true;
  polling: Array<
    | { handler: GraphQLDataResponseFunction<Params>; time?: number }
    | { response: Result; time?: number }
  >;
}

export type GraphQLDataResponse<Params = GraphQLParams, Result = GraphQLExecutionResult> =
  | GraphQLDataResponseFunction<Params>
  | GraphQLDataResponseGenerator<Params>
  | GraphQLPollingObject<Params, Result>
  | Result;

export interface GraphQLRequestConfig {
  data: GraphQLDataResponse;
  identifier: GraphQLIdentifier;
  kind: 'graphql';
  match?: GraphQLMatch;
  operationType: GraphQLOperationType;
  settings?: GraphQLSettings;
}

export interface GraphQLRequestArtifact extends Omit<GraphQLRequestConfig, 'data'> {
  baseUrl: string;
  componentInterceptors?: Interceptor[];
  data: GraphQLDataResponseFunction | GraphQLExecutionResult;
  weight: number;
}
