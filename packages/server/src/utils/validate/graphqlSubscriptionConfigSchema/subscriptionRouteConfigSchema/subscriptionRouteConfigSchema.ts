import { z } from 'zod';

import { isPlainObject } from '@/utils/helpers';

import { settingsSchema } from '../../settingsSchema/settingsSchema';
import { plainObjectSchema, variablesMatchSchema } from '../../utils';

export const subscriptionRouteConfigSchema = z
  .custom((value) => isPlainObject(value) && 'data' in value)
  .pipe(
    z.strictObject({
      data: z.union([z.function(), z.any()]),
      entities: plainObjectSchema(
        z.strictObject({
          variables: variablesMatchSchema.optional()
        })
      ).optional(),
      settings: plainObjectSchema(settingsSchema.pick({ delay: true })).optional()
    })
  );
