import { z } from 'zod';

import { isPlainObject } from '@/utils/helpers';

import { settingsSchema } from '../settingsSchema/settingsSchema';
import { mappedEntitySchema, plainObjectSchema, variablesEntitySchema } from '../utils';

export const graphqlRequestConfigSchema = z
  .custom((value) => isPlainObject(value) && 'data' in value)
  .pipe(
    z.strictObject({
      kind: z.literal('graphql'),
      identifier: z.union([z.string(), z.instanceof(RegExp)]),
      operationType: z.enum(['query', 'mutation']),
      data: z.union([z.function(), z.record(z.unknown())]),
      match: plainObjectSchema(
        z.strictObject({
          headers: mappedEntitySchema.optional(),
          cookies: mappedEntitySchema.optional(),
          queries: mappedEntitySchema.optional(),
          variables: variablesEntitySchema.optional()
        })
      ).optional(),
      settings: plainObjectSchema(settingsSchema).optional()
    })
  );
