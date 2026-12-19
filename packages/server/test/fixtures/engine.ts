import { mock } from 'mock-config-server';
import { createMockServer, graphql, rest, ws } from 'mock-config-server/engine';

const config = mock(
  { staticPath: { prefix: '/assets', path: '/files' } },
  {
    configs: [
      rest.get('/users', ({ queries }) => Response.json(queries)),
      graphql.query('Viewer', { data: { id: 1 } }),
      ws.message(({ raw }) => raw)
    ]
  }
);

export const engine = createMockServer(config);
