import type { MockServerConfig, MockServerEngine, RestRequestArtifact } from '@/utils/types';

import { createRestHandler, prepareRestRequestArtifacts } from '@/core/rest';
import { calculateMatchWeight, getBaseUrl } from '@/utils/helpers';
import { validateMockServerConfig } from '@/utils/validate';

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
        path: config.path,
        data: config.data,
        match: config.match,
        settings: config.settings,
        weight: calculateMatchWeight(config.match)
      });
    }
  }

  const preparedRestArtifacts = prepareRestRequestArtifacts(restArtifacts);

  return { handleRequest: createRestHandler(preparedRestArtifacts) };
};
