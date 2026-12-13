import type { FormattedExecutionResult } from 'graphql';

import type { GRAPHQL_POLLING_CONFIG } from '@/utils/constants';

import type { Interceptor } from './interceptors';
import type { PropertyMatch, VariablesMatch } from './match';
import type { RestParams } from './rest';
import type { MaybePromise } from './utils';
import type { PlainObject } from './values';

export type GraphQLOperationType = 'mutation' | 'query';
export type GraphQLTransportWsOperationType = 'subscription';

export type GraphQLMatchField = 'cookies' | 'headers' | 'queries' | 'variables';

export type GraphQLMatchCondition<Field extends GraphQLMatchField = GraphQLMatchField> =
  Field extends 'variables' ? VariablesMatch : PropertyMatch;

export type GraphQLIdentifier = string | RegExp;

export type GraphQLMatch = {
  [Field in GraphQLMatchField]?: GraphQLMatchCondition<Field>;
};

export interface GraphQLSettings {
  readonly delay?: number;
  readonly status?: number;
}

export type GraphQLExecutionResult<
  Data extends object = object,
  Extensions = PlainObject
> = FormattedExecutionResult<Data, Extensions>;

export interface GraphQLParams<
  Queries = RestParams['queries'],
  Body = PlainObject | undefined,
  Variables extends object = PlainObject
> extends Pick<
  RestParams,
  'broadcast' | 'clearCookie' | 'context' | 'cookies' | 'request' | 'setCookie' | 'setDelay'
> {
  body: Body;
  match: GraphQLMatch;
  queries: Queries;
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
