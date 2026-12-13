import { z } from 'zod';

import { settingsSchema } from '../settingsSchema/settingsSchema';
import { plainObjectSchema, propertyMatchSchema, variablesMatchSchema } from '../utils';

export const graphqlRequestConfigSchema = z.strictObject({
  kind: z.literal('graphql'),
  identifier: z.union([z.string(), z.instanceof(RegExp)]),
  operationType: z.enum(['query', 'mutation']),
  data: z.union([z.function(), z.record(z.unknown())]),
  match: plainObjectSchema(
    z.strictObject({
      headers: propertyMatchSchema.optional(),
      cookies: propertyMatchSchema.optional(),
      queries: propertyMatchSchema.optional(),
      variables: variablesMatchSchema.optional()
    })
  ).optional(),
  settings: plainObjectSchema(settingsSchema).optional()
});
