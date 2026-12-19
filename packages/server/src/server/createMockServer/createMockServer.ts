import type {
  MockServerConfig,
  MockServerEngine,
  RestRequestArtifact,
  WsArtifacts
} from '@/utils/types';

import { calculateMatchWeight, getBaseUrl } from '@/utils/helpers';
import { validateMockServerConfig } from '@/utils/validate';

import { applyCorsHeaders, resolveCors } from '../../core/cors';
import { createRestHandler } from '../../core/rest/createRestHandler/createRestHandler';
import { createRestData, createStaticHandler } from '../../core/rest/createRestHandler/helpers';
import { prepareRestRequestArtifacts } from '../../core/rest/createRestRoute/helpers';
import { createWsHandler } from '../../core/ws/createWsHandler/createWsHandler';

export const createMockServer = (mockServerConfig: MockServerConfig): MockServerEngine => {
  validateMockServerConfig(mockServerConfig);

  const { settings, components } = mockServerConfig;
  const artifacts: { rest: RestRequestArtifact[]; ws: WsArtifacts } = {
    rest: [],
    ws: { connection: [], message: [], close: [], error: [] }
  };

  for (const component of components) {
    const baseUrl = getBaseUrl(settings.baseUrl, component.baseUrl);

    for (const config of component.configs) {
      if (!('kind' in config)) continue;

      const shared = {
        baseUrl,
        componentInterceptors: component.interceptors,
        weight: calculateMatchWeight(config.match)
      };

      if (config.kind === 'rest') {
        artifacts.rest.push({ ...shared, ...config, data: createRestData(config.data) });
        continue;
      }

      switch (config.type) {
        case 'connection':
          artifacts.ws.connection.push({ ...shared, ...config });
          break;
        case 'message':
          artifacts.ws.message.push({ ...shared, ...config });
          break;
        case 'close':
          artifacts.ws.close.push({ ...shared, ...config });
          break;
        case 'error':
          artifacts.ws.error.push({ ...shared, ...config });
          break;
      }
    }
  }

  for (const routes of Object.values(artifacts.ws)) {
    routes.sort((first, second) => second.weight - first.weight);
  }

  const { handleConnection, broadcast } = createWsHandler(artifacts.ws, settings.interceptors);
  const handleStaticRequest = createStaticHandler(settings);
  const preparedRestArtifacts = prepareRestRequestArtifacts(artifacts.rest);
  const handleRestRequest = createRestHandler(
    preparedRestArtifacts,
    broadcast,
    settings.interceptors
  );

  return {
    handleConnection,
    async handleRequest(request, options) {
      const cors = await resolveCors(request, settings.cors);
      if (cors?.preflight) return new Response(null, { status: 204, headers: cors.headers });

      const response =
        (await handleStaticRequest(request, options)) ??
        (await handleRestRequest(request, options));

      return cors ? applyCorsHeaders(response, cors.headers) : response;
    }
  };
};
