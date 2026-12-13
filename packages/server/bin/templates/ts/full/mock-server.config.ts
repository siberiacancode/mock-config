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
      rest.get(
        '/poll',
        rest.polling([{ handler: ({ queries }) => Response.json(queries.test ?? null) }])
      ),
      rest.get<{ params: { id: string } }>('/users/:id', ({ params }) => {
        const user = users[Number(params.id) - 1];
        if (!user) {
          return Response.json({ error: 'Not found' }, { status: 404 });
        }
        return Response.json(user);
      })
    ]
  },
  {
    name: 'graphql',
    baseUrl: '/graphql',
    configs: [
      graphql.query('GetUsers', { data: { users } }),
      graphql.query<{ variables: { id: string } }>('GetUser', ({ variables }) => {
        const user = users[Number(variables.id) - 1];

        if (!user) {
          return Response.json({ data: { user: null } }, { status: 404 });
        }

        return Response.json({ data: { user } });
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
      ws.message(async ({ connection, setDelay }) => {
        await setDelay(200);
        connection.send({ ok: true });
      })
    ]
  }
);
