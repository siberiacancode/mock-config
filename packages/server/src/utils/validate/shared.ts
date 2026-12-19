import { z } from 'zod';

import { GRAPHQL_POLLING_CONFIG, REST_FILE_CONFIG, REST_POLLING_CONFIG } from '@/utils/constants';
import { isComparator } from '@/utils/helpers';

const INVALID_STATUS = 'Expected an integer between 200 and 599';

export const validationOptions: z.core.ParseContext<z.core.$ZodIssue> = {
  reportInput: true,
  error: (issue) => (issue.code === 'invalid_type' ? `Expected ${issue.expected}` : undefined)
};

export const pathSchema = z.string().startsWith('/');
export const plainObject = z.custom<Record<PropertyKey, unknown>>(
  z.util.isPlainObject,
  'Expected a plain object'
);

export const delay = z.number().nonnegative('Expected a non-negative delay').optional();
export const httpSettings = {
  status: z.int(INVALID_STATUS).min(200, INVALID_STATUS).max(599, INVALID_STATUS).optional(),
  delay
};

export const routeSettings = (match: z.ZodRawShape, settings: z.ZodRawShape = {}) =>
  plainObject
    .pipe(
      z.strictObject({
        ...settings,
        match: plainObject.pipe(z.strictObject(match)).optional()
      })
    )
    .optional();

export const isResponseHelper = (value: object) =>
  REST_FILE_CONFIG in value || REST_POLLING_CONFIG in value || GRAPHQL_POLLING_CONFIG in value;

export const comparator = z.custom(isComparator);

const primitive = z.union([z.boolean(), z.number(), z.string()], {
  error: 'Expected a boolean, number or string'
});

const condition = z.union([primitive, z.array(primitive), comparator], {
  error: 'Expected a boolean, number, string, array of these values or a comparator'
});

export const propertyMatch = z
  .union([comparator, z.record(z.string(), condition)], {
    error: 'Expected a set of conditions or a comparator'
  })
  .optional();

const queryValue: z.ZodType = z.lazy(() =>
  z.union([primitive, z.array(queryValue), z.record(z.string(), queryValue)])
);

export const requestMatch = {
  headers: propertyMatch,
  cookies: propertyMatch,
  queries: z.union([comparator, z.record(z.string(), z.union([queryValue, comparator]))]).optional()
};

// ✅ important: Select the matching form before parsing so errors point to its fields.
export const selectSchema = (select: (value: Record<PropertyKey, unknown>) => z.ZodType) =>
  plainObject.superRefine((value, context) => {
    const result = select(value).safeParse(value, validationOptions);
    if (!result.success) {
      for (const issue of result.error.issues) context.addIssue({ ...issue });
    }
  });

export const pollingSchema = (response: z.ZodType, file?: z.ZodType) => {
  const time = z.number().nonnegative().optional();
  const responseItem = z.strictObject({ response, time });
  const handlerItem = z.strictObject({ handler: z.function(), time });
  const fileItem = file && z.strictObject({ file, time });
  const missingItem = z.never({
    error: file ? 'Expected response, handler or file' : 'Expected response or handler'
  });

  const item = selectSchema((value) => {
    if ('handler' in value) return handlerItem;
    if (fileItem && 'file' in value) return fileItem;
    return 'response' in value ? responseItem : missingItem;
  });

  return z.array(item);
};
