import { graphql, mock, startMockServer } from 'mock-config-server';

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
    graphql.query<{
      body: { variables: GetUserVariables };
      response: GetUserResponse;
    }>('GetUser', ({ request }) => ({
      data: {
        user: { id: request.body.variables.id, name: 'John' }
      }
    })),
    graphql.query<{
      body: { variables: GetUserVariables };
      response: GetUserResponse;
    }>(
      'GetUser',
      { data: { user: { id: '2', name: 'Jane' } } },
      { match: { variables: { id: '2' } } }
    )
  ]
});

startMockServer(mockServerConfig);
