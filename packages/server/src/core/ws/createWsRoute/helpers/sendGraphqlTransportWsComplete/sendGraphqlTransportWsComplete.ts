import type { WsConnection } from '@/utils/types';

export const sendGraphqlTransportWsComplete = (socket: WsConnection, id: string) => {
  socket.send(JSON.stringify({ id, type: 'complete' }));
};
