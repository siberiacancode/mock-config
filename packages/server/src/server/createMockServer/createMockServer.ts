import type { MockServerConfig, MockServerEngine, RestRequestArtifact } from '@/utils/types';

import { calculateMatchWeight, getBaseUrl } from '@/utils/helpers';
import { validateMockServerConfig } from '@/utils/validate';

import { applyCorsHeaders, resolveCors } from '../../core/cors';
import { createRestHandler } from '../../core/rest/createRestHandler/createRestHandler';
import { prepareRestRequestArtifacts } from '../../core/rest/createRestRoute/helpers';

export const createMockServer = (mockServerConfig: MockServerConfig): MockServerEngine => {
  validateMockServerConfig(mockServerConfig);

  const { settings, components } = mockServerConfig;
  const restArtifacts: RestRequestArtifact[] = [];

  for (const component of components) {
    const baseUrl = getBaseUrl(settings.baseUrl, component.baseUrl);

    for (const config of component.configs) {
      if (!('kind' in config) || config.kind !== 'rest') continue;

      restArtifacts.push({
        baseUrl,
        method: config.method,
        componentInterceptors: component.interceptors,
        path: config.path,
        data: config.data,
        match: config.match,
        settings: config.settings,
        weight: calculateMatchWeight(config.match)
      });
    }
  }

  const preparedRestArtifacts = prepareRestRequestArtifacts(restArtifacts);
  const handleRestRequest = createRestHandler(preparedRestArtifacts, settings.interceptors);

  return {
    async handleRequest(request) {
      const cors = await resolveCors(request, settings.cors);
      if (cors?.preflight) return new Response(null, { status: 204, headers: cors.headers });

      const response = await handleRestRequest(request);
      return cors ? applyCorsHeaders(response, cors.headers) : response;
    }
  };
};
