import { z } from 'zod';

import type { Comparator } from '@/utils/types';

import { isComparator } from '@/utils/helpers';

import { plainObjectSchema } from '../../utils';

export const closeRouteConfigSchema = z.strictObject({
  kind: z.literal('ws'),
  type: z.literal('close'),
  data: z.function(),
  match: plainObjectSchema(
    z.strictObject({
      code: z.union([z.number(), z.custom<Comparator>(isComparator)]).optional(),
      reason: z.union([z.string(), z.custom<Comparator>(isComparator)]).optional()
    })
  ).optional()
});
