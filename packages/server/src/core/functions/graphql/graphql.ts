import type {
  GraphQLDataResponse,
  GraphQLExecutionResult,
  GraphQLIdentifier,
  GraphQLMatch,
  GraphQLOperationType,
  GraphQLParams,
  GraphQLPollingObject,
  GraphQLRequestConfig,
  GraphQLSettings,
  GraphqlTransportWsDataResponse,
  GraphqlTransportWsExecutionResult,
  GraphqlTransportWsMatch,
  GraphqlTransportWsRequestConfig,
  GraphqlTransportWsSettings
} from '@/utils/types';

import { graphql as graphqlInterceptors } from '@/core/interceptors';
import { GRAPHQL_POLLING_CONFIG } from '@/utils/constants';
import {
  graphqlArgumentsSchema,
  graphqlPollingArgumentsSchema,
  graphqlSubscriptionArgumentsSchema,
  withValidation
} from '@/utils/validate';

interface GraphQLRequestInput {
  body?: unknown;
  queries?: unknown;
  response?: GraphQLExecutionResult;
  variables?: object;
}

type GraphQLFactorySettings = GraphQLSettings & {
  match?: GraphQLMatch;
};

type GraphQLInlineResponse<Input extends GraphQLRequestInput> = GraphQLExecutionResult &
  Input['response'];

type GraphQLRequestBody<Input> = Input extends { body: infer Body }
  ? Body
  : NonNullable<GraphQLParams['body']>;

type GraphQLHandlerParams<
  Input extends GraphQLRequestInput,
  Operation extends GraphQLOperationType = GraphQLOperationType
> = GraphQLParams<
  Input extends { queries: infer Queries } ? Queries : GraphQLParams['queries'],
  Operation extends 'query' ? GraphQLRequestBody<Input> | undefined : GraphQLRequestBody<Input>,
  Input extends { variables: infer Variables extends object }
    ? Variables
    : GraphQLParams['variables']
>;

type GraphQLFactoryData<
  Input extends GraphQLRequestInput,
  Operation extends GraphQLOperationType
> = GraphQLDataResponse<GraphQLHandlerParams<Input, Operation>, GraphQLInlineResponse<Input>>;

interface GraphqlTransportWsRequestInput {
  response?: GraphqlTransportWsExecutionResult;
}

type GraphqlTransportWsFactorySettings = GraphqlTransportWsSettings & {
  match?: GraphqlTransportWsMatch;
};

type GraphqlTransportWsInlineResponse<Input extends GraphqlTransportWsRequestInput> =
  Input['response'] extends GraphqlTransportWsExecutionResult
    ? Input['response']
    : GraphqlTransportWsExecutionResult;

const createGraphQLFactory = <Operation extends GraphQLOperationType>(operationType: Operation) => {
  function createRequestConfig(
    identifier: GraphQLIdentifier,
    data: GraphQLFactoryData<GraphQLRequestInput, Operation>,
    settings?: GraphQLFactorySettings
  ): GraphQLRequestConfig;
  function createRequestConfig<Input extends GraphQLRequestInput>(
    identifier: GraphQLIdentifier,
    data: GraphQLFactoryData<Input, Operation>,
    settings?: GraphQLFactorySettings
  ): GraphQLRequestConfig;
  function createRequestConfig(
    identifier: GraphQLIdentifier,
    data: GraphQLDataResponse<never>,
    { match = {}, ...settings }: GraphQLFactorySettings = {}
  ): GraphQLRequestConfig {
    return {
      kind: 'graphql',
      identifier,
      operationType,
      data: data as GraphQLDataResponse,
      match,
      settings
    };
  }

  return withValidation(`graphql.${operationType}`, graphqlArgumentsSchema, createRequestConfig);
};

const subscription = <
  Input extends GraphqlTransportWsRequestInput = GraphqlTransportWsRequestInput
>(
  identifier: GraphQLIdentifier,
  data: GraphqlTransportWsDataResponse<GraphqlTransportWsInlineResponse<Input>>,
  { match = {}, ...settings }: GraphqlTransportWsFactorySettings = {}
): GraphqlTransportWsRequestConfig => ({
  kind: 'graphql-subscription',
  operationType: 'subscription',
  identifier,
  data,
  match,
  settings
});

const polling = <Input extends GraphQLRequestInput = GraphQLRequestInput>(
  value: GraphQLPollingObject<GraphQLHandlerParams<Input>, GraphQLInlineResponse<Input>>['polling']
): GraphQLPollingObject<GraphQLHandlerParams<Input>, GraphQLInlineResponse<Input>> => ({
  [GRAPHQL_POLLING_CONFIG]: true,
  polling: value
});

export const graphql = {
  ...graphqlInterceptors,
  mutation: createGraphQLFactory('mutation'),
  polling: withValidation('graphql.polling', graphqlPollingArgumentsSchema, polling),
  query: createGraphQLFactory('query'),
  subscription: withValidation(
    'graphql.subscription',
    graphqlSubscriptionArgumentsSchema,
    subscription
  )
};
