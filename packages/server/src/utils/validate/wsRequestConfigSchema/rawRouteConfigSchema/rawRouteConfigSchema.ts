import { z } from 'zod';

import type { Comparator } from '@/utils/types';

import { isComparator } from '@/utils/helpers';

import { settingsSchema } from '../../settingsSchema/settingsSchema';
import { plainObjectSchema } from '../../utils';

export const rawRouteConfigSchema = z.strictObject({
  kind: z.literal('ws'),
  type: z.literal('message'),
  data: z.function(),
  match: plainObjectSchema(
    z.strictObject({
      isBinary: z.union([z.boolean(), z.custom<Comparator>(isComparator)]).optional(),
      raw: z.function().optional()
    })
  ).optional(),
  settings: plainObjectSchema(settingsSchema.pick({ delay: true })).optional()
});
