import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

const engine = createMockServer(
  mock({
    configs: [
      rest.sse('/events', async ({ client, setDelay }) => {
        client.send('started');
        await setDelay(1000);
        client.send('done');
        client.close();
      }),
      rest.stream<{ body: { message: string } }>('/echo', ({ body, client }) => {
        client.send(body.message);
        client.close();
      })
    ]
  })
);

nodeAdapter(engine).listen(3000);
