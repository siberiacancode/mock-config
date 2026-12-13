import { z } from 'zod';

import { closeRouteConfigSchema } from './closeRouteConfigSchema/closeRouteConfigSchema';
import { connectionRouteConfigSchema } from './connectionRouteConfigSchema/connectionRouteConfigSchema';
import { errorRouteConfigSchema } from './errorRouteConfigSchema/errorRouteConfigSchema';
import { rawRouteConfigSchema } from './rawRouteConfigSchema/rawRouteConfigSchema';

export const wsRequestConfigSchema = z.discriminatedUnion('type', [
  connectionRouteConfigSchema,
  rawRouteConfigSchema,
  closeRouteConfigSchema,
  errorRouteConfigSchema
]);
