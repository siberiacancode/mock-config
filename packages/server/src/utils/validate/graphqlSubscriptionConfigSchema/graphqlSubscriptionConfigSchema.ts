import { z } from 'zod';

import { settingsSchema } from '../settingsSchema/settingsSchema';
import { plainObjectSchema, variablesMatchSchema } from '../utils';

export const graphqlSubscriptionRequestConfigSchema = z.strictObject({
  kind: z.literal('graphql-subscription'),
  identifier: z.union([z.string(), z.instanceof(RegExp)]),
  operationType: z.literal('subscription'),
  data: z.union([z.function(), z.record(z.unknown())]),
  match: plainObjectSchema(
    z.strictObject({ variables: variablesMatchSchema.optional() })
  ).optional(),
  settings: plainObjectSchema(settingsSchema.pick({ delay: true })).optional()
});
