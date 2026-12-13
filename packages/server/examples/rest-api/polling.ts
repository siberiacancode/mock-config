import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

const engine = createMockServer(
  mock({
    configs: [
      rest.get(
        '/jobs/:id',
        rest.polling([
          { response: { status: 'pending' }, time: 1000 },
          { handler: ({ params }) => Response.json({ id: params.id, status: 'done' }) },
          { file: './report.pdf' }
        ])
      ),
      rest.get('/status', function* () {
        yield Response.json({ status: 'pending' });
        return Response.json({ status: 'done' });
      })
    ]
  })
);

nodeAdapter(engine).listen(3000);
