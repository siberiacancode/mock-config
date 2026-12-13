import { mock, rest } from 'mock-config-server';

const users = [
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
      rest.get('/users/:id', ({ params }) => {
        const user = users[Number(params.id) - 1];
        if (!user) {
          return Response.json({ error: 'Not found' }, { status: 404 });
        }
        return Response.json(user);
      }),
      rest.post('/users', ({ body }) => {
        users.push(body);
        return Response.json(body);
      }),
      rest.put('/users/:id', ({ body, params }) => {
        users[Number(params.id) - 1] = body;
        return Response.json(body);
      }),
      rest.delete('/users/:id', ({ params }) => {
        users.splice(Number(params.id) - 1, 1);
        return Response.json({ ok: true });
      })
    ]
  }
);
