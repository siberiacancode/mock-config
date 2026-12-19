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
      ws.message(async ({ connection, setDelay }) => {
        await setDelay(200);
        connection.send({ ok: true });
      })
    ]
  }
);
