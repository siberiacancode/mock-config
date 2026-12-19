import { z } from 'zod';

import { settingsSchema } from '../../settingsSchema/settingsSchema';
import { mappedEntitySchema, plainObjectSchema } from '../../utils';

export const connectionRouteConfigSchema = z.strictObject({
  kind: z.literal('ws'),
  type: z.literal('connection'),
  data: z.function(),
  match: plainObjectSchema(
    z.strictObject({
      headers: mappedEntitySchema.optional(),
      cookies: mappedEntitySchema.optional(),
      queries: mappedEntitySchema.optional()
    })
  ).optional(),
  settings: plainObjectSchema(settingsSchema.pick({ delay: true })).optional()
});
