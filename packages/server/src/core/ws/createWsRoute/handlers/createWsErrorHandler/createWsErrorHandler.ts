import type { ErrorWsRequestArtifact, WsErrorParams } from '@/utils/types';

import { callWsRequestInterceptors, callWsResponseInterceptors } from '@/core/interceptors';
import { sleep } from '@/utils/helpers';

import type { WsHandlerContext } from '../types';

import { isErrorRequestMatched } from '../../helpers';

interface CreateWsErrorHandlerParams extends WsHandlerContext {
  artifacts: ErrorWsRequestArtifact[];
}

export const createWsErrorHandler =
  ({
    artifacts,
    handshake,
    serverInterceptors,
    socket,
    broadcast,
    createWsEventContext,
    send,
    setDelay
  }: CreateWsErrorHandlerParams) =>
  async (error: NodeJS.ErrnoException) => {
    const event = createWsEventContext();
    const meta = { type: 'ws', event: 'error' } as const;

    await callWsRequestInterceptors(
      { event, meta, error, socket, broadcast, send },
      serverInterceptors
    );

    const matchedArtifact = artifacts.find((artifact) =>
      isErrorRequestMatched(error, artifact.config.entities)
    );

    if (!matchedArtifact) return;

    await callWsRequestInterceptors(
      { event, meta, error, socket, broadcast, send },
      matchedArtifact.componentInterceptors ?? []
    );

    const params: WsErrorParams = {
      event,
      broadcast,
      error,
      handshake,
      socket,
      send,
      setDelay
    };

    if (matchedArtifact.config.settings?.delay) {
      await sleep(matchedArtifact.config.settings.delay);
    }

    const resolvedData = await matchedArtifact.config.data(params);

    await callWsResponseInterceptors(
      { event, data: resolvedData, meta, socket, broadcast, send },
      {
        componentInterceptors: matchedArtifact.componentInterceptors,
        serverInterceptors
      }
    );
  };
