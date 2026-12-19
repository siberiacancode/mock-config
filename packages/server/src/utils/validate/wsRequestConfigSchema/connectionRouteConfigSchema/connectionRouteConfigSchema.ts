import { z } from 'zod';

import { settingsSchema } from '../../settingsSchema/settingsSchema';
import { plainObjectSchema, propertyMatchSchema } from '../../utils';

export const connectionRouteConfigSchema = z.strictObject({
  kind: z.literal('ws'),
  type: z.literal('connection'),
  data: z.function(),
  match: plainObjectSchema(
    z.strictObject({
      headers: propertyMatchSchema.optional(),
      cookies: propertyMatchSchema.optional(),
      queries: propertyMatchSchema.optional()
    })
  ).optional(),
  settings: plainObjectSchema(settingsSchema.pick({ delay: true })).optional()
});
