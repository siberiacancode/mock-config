import { z } from 'zod';

import { comparator, delay, requestMatch, routeSettings } from './shared';

const stringMatch = z
  .union([z.string(), comparator], {
    error: 'Expected a string or a comparator'
  })
  .optional();

const numberMatch = z
  .union([z.number(), comparator], {
    error: 'Expected a number or a comparator'
  })
  .optional();

const booleanMatch = z
  .union([z.boolean(), comparator], {
    error: 'Expected a boolean or a comparator'
  })
  .optional();

const eventArguments = (match: z.ZodRawShape, settings?: z.ZodRawShape) =>
  z.tuple([z.function(), routeSettings(match, settings)]);

export const wsArgumentsSchema = {
  connection: eventArguments(requestMatch, { delay }),
  message: eventArguments({ isBinary: booleanMatch, raw: z.function().optional() }, { delay }),
  close: eventArguments({ code: numberMatch, reason: stringMatch }),
  error: eventArguments({ code: stringMatch, message: stringMatch })
};
