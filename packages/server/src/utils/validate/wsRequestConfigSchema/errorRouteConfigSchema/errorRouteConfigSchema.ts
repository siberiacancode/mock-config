import { z } from 'zod';

import type { Comparator } from '@/utils/types';

import { isComparator } from '@/utils/helpers';

import { plainObjectSchema } from '../../utils';

export const errorRouteConfigSchema = z.strictObject({
  kind: z.literal('ws'),
  type: z.literal('error'),
  data: z.function(),
  match: plainObjectSchema(
    z.strictObject({
      code: z.union([z.string(), z.custom<Comparator>(isComparator)]).optional(),
      message: z.union([z.string(), z.custom<Comparator>(isComparator)]).optional()
    })
  ).optional()
});
