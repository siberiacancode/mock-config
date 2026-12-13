import { graphql, mock } from 'mock-config-server';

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
    name: 'graphql',
    baseUrl: '/graphql',
    configs: [
      graphql.query('GetUsers', { data: { users } }),
      graphql.query<{ variables: { id: string } }>('GetUser', ({ variables }) => {
        const user = users[Number(variables.id) - 1];
        if (!user) {
          return Response.json({ errors: [{ message: 'Not found' }] }, { status: 404 });
        }
        return Response.json({ data: user });
      })
    ]
  }
);
