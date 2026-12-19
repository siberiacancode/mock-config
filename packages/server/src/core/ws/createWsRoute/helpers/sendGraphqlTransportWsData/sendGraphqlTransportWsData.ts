import type { GraphqlTransportWsExecutionResult, WsConnection } from '@/utils/types';

export const sendGraphqlTransportWsData = (
  socket: WsConnection,
  id: string,
  payload: GraphqlTransportWsExecutionResult
) => {
  if (payload === undefined) return;
  socket.send(JSON.stringify({ id, type: 'next', payload }));
};
