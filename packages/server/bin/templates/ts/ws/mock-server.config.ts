import { mock, ws } from 'mock-config-server';

export default mock(
  { port: 7777 },
  {
    name: 'ws',
    baseUrl: '/ws',
    configs: [
      ws.connection(() => ({
        message: `${new Date().toISOString()} Hello from server`
      })),
      ws.message(async (params) => {
        await params.setDelay(200);
        params.connection.send({ ok: true });
      })
    ]
  }
);
