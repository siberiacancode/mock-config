import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

interface User {
  id: number;
  name: string;
  role: 'admin' | 'developer';
}

interface UpdateUserBody {
  name: string;
  role: User['role'];
}

export const mockServerConfig = mock({
  configs: [
    rest.patch<{
      params: { id: string };
      body: UpdateUserBody;
      response: User;
    }>('/users/:id', ({ body, params }) =>
      Response.json({
        id: Number(params.id),
        name: body.name,
        role: body.role
      })
    ),
    rest.get<{ queries: { role: User['role'] }; response: User[] }>(
      '/users',
      [{ id: 1, name: 'John', role: 'admin' }],
      { match: { queries: { role: 'admin' } } }
    )
  ]
});

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
