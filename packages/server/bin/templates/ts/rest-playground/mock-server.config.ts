import { mock, rest } from 'mock-config-server';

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
      rest.get<{ params: { id: string } }>('/users/:id', ({ params }) => {
        const user = users[Number(params.id) - 1];
        if (!user) {
          return Response.json({ error: 'Not found' }, { status: 404 });
        }
        return Response.json(user);
      }),
      rest.post<{ body: User }>('/users', ({ body }) => {
        users.push(body);
        return Response.json(body);
      }),
      rest.put<{ params: { id: string }; body: User }>('/users/:id', ({ body, params }) => {
        users[Number(params.id) - 1] = body;
        return Response.json(body);
      }),
      rest.delete<{ params: { id: string } }>('/users/:id', ({ params }) => {
        users.splice(Number(params.id) - 1, 1);
        return Response.json({ ok: true });
      })
    ]
  }
);
