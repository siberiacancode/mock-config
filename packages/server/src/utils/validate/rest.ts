import { z } from 'zod';

import type { RestMethod } from '@/utils/types';

import { REST_FILE_CONFIG, REST_POLLING_CONFIG } from '@/utils/constants';

import {
  comparator,
  httpSettings,
  isResponseHelper,
  pathSchema,
  pollingSchema,
  propertyMatch,
  requestMatch,
  routeSettings
} from './shared';

const path = z
  .union([pathSchema, z.instanceof(RegExp)], {
    error: 'Expected a path starting with "/" or a regular expression'
  })
  .superRefine((value, context) => {
    if (typeof value !== 'string') return;

    const names = new Set<string>();
    for (const segment of value.split('/')) {
      if (!segment.startsWith(':')) continue;
      const name = segment.slice(1);
      if (names.has(name)) {
        context.addIssue({ code: 'custom', message: `Duplicate path parameter "${name}"` });
        return;
      }
      names.add(name);
    }
  });

const body = z.union(
  [z.string(), z.record(z.string(), z.unknown()), z.array(z.unknown()), comparator],
  {
    error: 'Expected a string, object, array or comparator'
  }
);

const settings = (method: RestMethod) =>
  routeSettings(
    {
      ...requestMatch,
      params: propertyMatch,
      ...(method !== 'get' && { body: body.optional() })
    },
    httpSettings
  );

const inlineResponse = z.custom((value) => {
  if (typeof value !== 'object' || value === null) {
    return typeof value !== 'function' && typeof value !== 'symbol' && typeof value !== 'bigint';
  }

  return !(value instanceof Promise) && !(value instanceof Response) && !isResponseHelper(value);
}, 'Expected response data');

const helper = z.custom(
  (value) =>
    z.util.isPlainObject(value) && (REST_FILE_CONFIG in value || REST_POLLING_CONFIG in value)
);

const response = z.union([inlineResponse, z.function(), helper], {
  error: 'Expected response data or a handler'
});

const file = z.string();

export const restFileArgumentsSchema = z.tuple([file]);
export const restPollingArgumentsSchema = z.tuple([pollingSchema(inlineResponse, file)]);
export const restArgumentsSchema = (method: RestMethod) =>
  z.tuple([path, response, settings(method)]);
export const restStreamArgumentsSchema = (method: 'get' | 'post') =>
  z.tuple([path, z.function(), settings(method)]);
