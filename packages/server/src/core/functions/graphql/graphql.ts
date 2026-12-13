import type {
  GraphQLDataResponse,
  GraphQLEntitiesByEntityName,
  GraphQLExecutionResult,
  GraphQLIdentifier,
  GraphQLOperationType,
  GraphQLParams,
  GraphQLPollingObject,
  GraphQLRequestConfig,
  GraphQLSettings,
  GraphqlTransportWsEntitiesByEntityName,
  GraphqlTransportWsExecutionResult,
  GraphqlTransportWsParams,
  GraphqlTransportWsRequestConfig,
  GraphqlTransportWsRouteConfig,
  GraphqlTransportWsSettings,
  MaybePromise
} from '@/utils/types';

import { graphql as graphqlInterceptors } from '@/core/interceptors';
import { GRAPHQL_POLLING_CONFIG } from '@/utils/constants';

interface GraphQLRequestInput {
  body?: unknown;
  queries?: unknown;
  response?: GraphQLExecutionResult;
  variables?: object;
}

type GraphQLFactorySettings = GraphQLSettings & {
  match?: GraphQLEntitiesByEntityName;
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
  match?: GraphqlTransportWsEntitiesByEntityName;
};

type GraphqlTransportWsInlineResponse<Input extends GraphqlTransportWsRequestInput> =
  Input['response'] extends GraphqlTransportWsExecutionResult
    ? Input['response']
    : GraphqlTransportWsExecutionResult;

type GraphqlTransportWsFunction<Input extends GraphqlTransportWsRequestInput> = (
  params: GraphqlTransportWsParams
) => MaybePromise<GraphqlTransportWsInlineResponse<Input>>;

type GraphqlTransportWsConfig<Input extends GraphqlTransportWsRequestInput> =
  | GraphqlTransportWsFunction<Input>
  | GraphqlTransportWsInlineResponse<Input>;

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

  return createRequestConfig;
};

const resolveSubscriptionConfigType = <Input extends GraphqlTransportWsRequestInput>(
  config: GraphqlTransportWsConfig<Input>
) => {
  if (typeof config === 'function') return { type: 'handler' as const, config };

  return { type: 'data' as const, config };
};

const createSubscriptionRouteConfig = <Input extends GraphqlTransportWsRequestInput>(
  config: GraphqlTransportWsConfig<Input>,
  factorySettings: GraphqlTransportWsFactorySettings = {}
): GraphqlTransportWsRouteConfig => {
  const resolvedConfig = resolveSubscriptionConfigType(config);
  const { match: entities = {}, ...settings } = factorySettings;

  switch (resolvedConfig.type) {
    case 'data': {
      return {
        data: resolvedConfig.config,
        entities,
        settings
      };
    }

    case 'handler': {
      return {
        data: resolvedConfig.config,
        entities,
        settings
      };
    }

    default: {
      throw new Error(
        `Unexpected subscription route config kind: ${JSON.stringify(config, null, 2)}`
      );
    }
  }
};

const createGraphqlTransportWsFactory = () => {
  function createRequestConfig<
    Input extends GraphqlTransportWsRequestInput = GraphqlTransportWsRequestInput
  >(
    identifier: GraphQLIdentifier,
    config: GraphqlTransportWsConfig<Input>,
    settings?: GraphqlTransportWsFactorySettings
  ): GraphqlTransportWsRequestConfig {
    return {
      identifier,
      operationType: 'subscription',
      routes: [createSubscriptionRouteConfig(config, settings)]
    };
  }

  return createRequestConfig;
};

const polling = <Input extends GraphQLRequestInput = GraphQLRequestInput>(
  value: GraphQLPollingObject<GraphQLHandlerParams<Input>, GraphQLInlineResponse<Input>>['polling']
): GraphQLPollingObject<GraphQLHandlerParams<Input>, GraphQLInlineResponse<Input>> => ({
  [GRAPHQL_POLLING_CONFIG]: true,
  polling: value
});

export const graphql = {
  ...graphqlInterceptors,
  mutation: createGraphQLFactory('mutation'),
  polling,
  query: createGraphQLFactory('query'),
  subscription: createGraphqlTransportWsFactory()
};
