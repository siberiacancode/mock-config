import { z } from 'zod';

import { isInterceptor } from '@/utils/helpers';

import { pathSchema, plainObject, selectSchema } from './shared';

const MAX_PORT = 65535;

export const portSchema = z.int().nonnegative().max(MAX_PORT);
export const baseUrlSchema = pathSchema;

const staticPath = z.union([pathSchema, z.strictObject({ prefix: pathSchema, path: pathSchema })], {
  error: 'Expected a path or an object with prefix and path'
});

export const staticPathSchema = z.union([staticPath, z.array(staticPath)], {
  error: 'Expected a path, an object with prefix and path or an array of either'
});

const origin = z.union([z.string(), z.instanceof(RegExp)], {
  error: 'Expected a string or a regular expression'
});

const cors = z.strictObject({
  origin: z.union([origin, z.array(origin), z.function()], {
    error: 'Expected an origin string, regular expression, array of origins or function'
  }),
  methods: z.array(z.enum(['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'])).optional(),
  allowedHeaders: z.array(z.string()).optional(),
  exposedHeaders: z.array(z.string()).optional(),
  credentials: z.boolean().optional(),
  maxAge: z.int().positive().optional()
});

const interceptors = z
  .array(z.custom(isInterceptor, 'Expected a request or response interceptor'))
  .optional();

export const serverOptionsSchema = z.object({
  baseUrl: baseUrlSchema.optional(),
  host: z.string().min(1).optional(),
  port: portSchema.optional(),
  staticPath: staticPathSchema.optional()
});

const settings = z.strictObject({
  ...serverOptionsSchema.shape,
  interceptors,
  cors: cors.optional()
});

const routeKinds = new Set<unknown>(['rest', 'graphql', 'graphql-subscription', 'ws']);
const route = z.custom(
  (value) => z.util.isPlainObject(value) && routeKinds.has(value.kind),
  'Expected a route created with rest, graphql or ws'
);

const component = z.strictObject({
  name: z.string().optional(),
  baseUrl: baseUrlSchema.optional(),
  interceptors,
  configs: z.array(route)
});

const firstArgument = selectSchema((value) => ('configs' in value ? component : settings));

export const mockArgumentsSchema = z.tuple([firstArgument], plainObject.pipe(component));
