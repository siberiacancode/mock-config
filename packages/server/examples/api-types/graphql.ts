import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

interface GetUserVariables {
  id: string;
}

interface GetUserResponse {
  data: {
    user: { id: string; name: string };
  };
}

export const mockServerConfig = mock({
  configs: [
    graphql.query<{ variables: GetUserVariables }>('GetUser', ({ variables }) =>
      Response.json({
        data: {
          user: { id: variables.id, name: 'John' }
        }
      })
    ),
    graphql.query<{ response: GetUserResponse }>(
      'GetUser',
      { data: { user: { id: '2', name: 'Jane' } } },
      { match: { variables: { id: '2' } } }
    )
  ]
});

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
