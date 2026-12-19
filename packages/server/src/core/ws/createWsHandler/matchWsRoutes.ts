import type { WsArtifacts } from '@/utils/types';

import { isPathWithinBaseUrl, trimTrailingSlashes } from '@/utils/helpers';

export const GRAPHQL_TRANSPORT_WS = 'graphql-transport-ws';

export const matchWsRoutes = (artifacts: WsArtifacts, pathname: string) => {
  const path = trimTrailingSlashes(pathname);
  const subscriptions = artifacts.subscriptions.filter(({ baseUrl }) => baseUrl === path);

  const matchesPrefix = ({ baseUrl }: { baseUrl: string }) =>
    isPathWithinBaseUrl(pathname, baseUrl);
  const raw = {
    connection: artifacts.connection.filter(matchesPrefix),
    message: artifacts.message.filter(matchesPrefix),
    close: artifacts.close.filter(matchesPrefix),
    error: artifacts.error.filter(matchesPrefix)
  };
  const hasRawRoutes = Object.values(raw).some((group) => group.length > 0);
  const supportsGraphQL = subscriptions.length > 0;

  const supportsProtocol = (protocol: string) =>
    protocol === GRAPHQL_TRANSPORT_WS ? supportsGraphQL : hasRawRoutes;

  const selectProtocol = (request: Request) => {
    if (!hasRawRoutes && !supportsGraphQL) return null;

    // ✅ important: On a subscription-only path the client must receive 4406 after the upgrade.
    const offered = request.headers.get('sec-websocket-protocol');
    if (!offered) return '';

    const protocols = offered.split(',').map((value) => value.trim());
    return protocols.find(supportsProtocol) ?? null;
  };

  return { path, subscriptions, raw, supportsProtocol, selectProtocol };
};
