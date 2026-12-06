import { mock, rest, startMockServer } from 'mock-config-server';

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
    }>('/users/:id', ({ request }) => ({
      id: Number(request.params.id),
      name: request.body.name,
      role: request.body.role
    })),
    rest.get<{ queries: { role: User['role'] }; response: User[] }>(
      '/users',
      [{ id: 1, name: 'John', role: 'admin' }],
      { match: { queries: { role: 'admin' } } }
    )
  ]
});

startMockServer(mockServerConfig);
