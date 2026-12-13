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
      graphql.query('GetUsers', () => Response.json({ data: { users } })),
      graphql.query<{ variables: { id: string } }>('GetUser', ({ variables }) => {
        const id = variables.id;
        const user = users[Number(id) - 1];
        if (!user) {
          return Response.json({ data: { user: null } }, { status: 404 });
        }
        return Response.json({ data: { user } });
      }),
      graphql.mutation<{ variables: User }>('CreateUser', ({ variables }) => {
        const user = variables;
        users.push(user);
        return Response.json({ data: { createUser: user } });
      }),
      graphql.mutation<{ variables: User & { id: string } }>('ChangeUser', ({ variables }) => {
        const { id, ...user } = variables;
        users[Number(id) - 1] = user;
        return Response.json({ data: { changeUser: user } });
      }),
      graphql.mutation<{ variables: { id: string } }>('DeleteUser', ({ variables }) => {
        users.splice(Number(variables.id) - 1, 1);
        return Response.json({ data: { deleteUser: true } });
      })
    ]
  }
);
