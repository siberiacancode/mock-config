import { z } from 'zod';

import { GRAPHQL_POLLING_CONFIG } from '@/utils/constants';

import {
  comparator,
  delay,
  httpSettings,
  isResponseHelper,
  pollingSchema,
  requestMatch,
  routeSettings
} from './shared';

const identifier = z.union([z.string(), z.instanceof(RegExp)], {
  error: 'Expected an operation name or a regular expression'
});

const variables = z
  .union([comparator, z.record(z.string(), z.unknown())], {
    error: 'Expected an object or a comparator'
  })
  .optional();

const response = z.custom(
  (value) => z.util.isPlainObject(value) && !isResponseHelper(value),
  'Expected a response object'
);

const polling = z.custom((value) => z.util.isPlainObject(value) && GRAPHQL_POLLING_CONFIG in value);

export const graphqlPollingArgumentsSchema = z.tuple([pollingSchema(response)]);

export const graphqlArgumentsSchema = z.tuple([
  identifier,
  z.union([response, z.function(), polling], {
    error: 'Expected a response object, a handler or graphql.polling()'
  }),
  routeSettings({ ...requestMatch, variables }, httpSettings)
]);

export const graphqlSubscriptionArgumentsSchema = z.tuple([
  identifier,
  z.union([response, z.function()], { error: 'Expected a response object or a handler' }),
  routeSettings({ variables }, { delay })
]);
