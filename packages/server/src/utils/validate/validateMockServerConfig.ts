import { z } from 'zod';

import type { MockServerConfig } from '@/utils/types';

import { baseUrlSchema } from './baseUrlSchema/baseUrlSchema';
import { corsSchema } from './corsSchema/corsSchema';
import { getMostSpecificPathFromError } from './getMostSpecificPathFromError';
import { getValidationMessageFromPath } from './getValidationMessageFromPath';
import { graphqlRequestConfigSchema } from './graphqlRequestConfigSchema/graphqlRequestConfigSchema';
import { graphqlSubscriptionRequestConfigSchema } from './graphqlSubscriptionConfigSchema/graphqlSubscriptionConfigSchema';
import { hostSchema } from './hostSchema/hostSchema';
import { interceptorsSchema } from './interceptorsSchema/interceptorsSchema';
import { portSchema } from './portSchema/portSchema';
import { restRequestConfigSchema } from './restRequestConfigSchema/restRequestConfigSchema';
import { staticPathSchema } from './staticPathSchema/staticPathSchema';
import { plainObjectSchema } from './utils';
import { wsRequestConfigSchema } from './wsRequestConfigSchema/wsRequestConfigSchema';

export const validateMockServerConfig = (mockServerConfig: MockServerConfig) => {
  const mockServerSettingsSchema = z.strictObject({
    baseUrl: baseUrlSchema.optional(),
    host: hostSchema.optional(),
    port: portSchema.optional(),
    staticPath: staticPathSchema.optional(),
    interceptors: plainObjectSchema(interceptorsSchema).optional(),
    cors: corsSchema.optional()
  });

  const mockServerComponentSchema = z.strictObject({
    name: z.string().optional(),
    baseUrl: baseUrlSchema.optional(),
    interceptors: plainObjectSchema(interceptorsSchema).optional(),
    configs: z.array(
      z.union([
        restRequestConfigSchema,
        graphqlRequestConfigSchema,
        graphqlSubscriptionRequestConfigSchema,
        wsRequestConfigSchema
      ])
    )
  });

  const mockServerConfigSchema = z.strictObject({
    settings: plainObjectSchema(mockServerSettingsSchema),
    components: z.array(mockServerComponentSchema)
  });

  const validationMockServerConfigSchemaResult = mockServerConfigSchema.safeParse(mockServerConfig);

  if (!validationMockServerConfigSchemaResult.success) {
    const path = getMostSpecificPathFromError(validationMockServerConfigSchemaResult.error);
    const validationMessage = getValidationMessageFromPath(path);
    throw new Error(
      `Validation Error: configuration${validationMessage} does not match the API schema. Click here to see correct type: https://github.com/siberiacancode/mock-config-server`
    );
  }
};
