import { z } from 'zod';

import type { RestMethod } from '@/utils/types';

import { isPlainObject } from '@/utils/helpers';

import { settingsSchema } from '../settingsSchema/settingsSchema';
import {
  bodyEntitySchema,
  mappedEntitySchema,
  plainObjectSchema,
  stringForwardSlashSchema
} from '../utils';

const baseRequestConfigSchema = (method: RestMethod) =>
  z
    .custom((value) => isPlainObject(value) && 'data' in value)
    .pipe(
      z.strictObject({
        kind: z.literal('rest'),
        path: z.union([stringForwardSlashSchema, z.instanceof(RegExp)]),
        method: z.literal(method),
        data: z.union([z.function(), z.any()]),
        match: plainObjectSchema(
          z.strictObject({
            headers: mappedEntitySchema.optional(),
            cookies: mappedEntitySchema.optional(),
            params: mappedEntitySchema.optional(),
            queries: mappedEntitySchema.optional(),
            ...(method !== 'get' && { body: bodyEntitySchema.optional() })
          })
        ).optional(),
        settings: plainObjectSchema(settingsSchema).optional()
      })
    );

export const restRequestConfigSchema = z.union([
  baseRequestConfigSchema('get'),
  baseRequestConfigSchema('post'),
  baseRequestConfigSchema('put'),
  baseRequestConfigSchema('delete'),
  baseRequestConfigSchema('patch'),
  baseRequestConfigSchema('options')
]);
