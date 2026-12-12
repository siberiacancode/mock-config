import { graphql, mock, rest, ws } from 'mock-config-server';

interface User {
  emoji: string;
  name: string;
}

const users: User[] = [
  { emoji: '🍎', name: 'Alice' },
  { emoji: '🍌', name: 'Bob' },
  { emoji: '🍒', name: 'Carol' },
  { emoji: '🍇', name: 'Dan' },
  { emoji: '🥝', name: 'Eve' }
];

export default mock(
  { port: 7777 },
  {
    name: 'rest',
    configs: [
      rest.get('/users', users),
      rest.get<{ queries: { test: 1 } }>(
        '/poll',
        rest.polling([{ handler: (params) => params.request.queries.test }])
      ),
      rest.get<{ params: { id: string } }>('/users/:id', (params) => {
        const user = users[Number(params.request.params.id) - 1];
        if (!user) {
          params.setStatusCode(404);
          return { error: 'Not found' };
        }
        return user;
      })
    ]
  },
  {
    name: 'graphql',
    baseUrl: '/graphql',
    configs: [
      graphql.query('GetUsers', { data: { users } }),
      graphql.query<{ body: { variables: { id: string } } }>('GetUser', (params) => {
        const user = users[Number(params.request.body.variables.id) - 1];

        if (!user) {
          params.setStatusCode(404);

          return {
            data: {
              error: 'Not found'
            }
          };
        }

        return {
          data: user
        };
      })
    ]
  },
  {
    name: 'ws',
    baseUrl: '/ws',
    configs: [
      ws.connection(() => ({
        message: `${new Date().toISOString()} Hello from server`
      })),
      ws.message(async (params) => {
        await params.setDelay(200);
        params.send({ ok: true });
      })
    ]
  }
);
