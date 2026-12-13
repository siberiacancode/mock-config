import { createMockServer, graphql, mock, nodeAdapter } from 'mock-config-server';

const COOKIE_NAME = 'auth-token';

export const mockServerConfig = mock(
  {
    interceptors: [
      graphql.response.query((response, params) => {
        const { operationName } = params;

        if (operationName === 'GetSession' && !params.cookies[COOKIE_NAME]) {
          return Response.json({ errors: [{ message: 'unauthorized' }] }, { status: 401 });
        }

        if (operationName === 'Logout') params.clearCookie(response, COOKIE_NAME);

        if (operationName === 'SignIn') {
          params.setCookie(response, COOKIE_NAME, 'mock-config-token', {
            maxAge: 3600,
            sameSite: true,
            secure: true
          });
        }

        return response;
      })
    ]
  },
  {
    configs: [
      graphql.query('GetSession', { data: { session: { id: 1, emoji: '🎉', role: 'admin' } } }),
      graphql.query('Logout', { data: { logout: { id: 1, emoji: '🎉', role: 'admin' } } }),
      graphql.query('SignIn', { data: { signIn: { success: true } } })
    ]
  }
);

nodeAdapter(createMockServer(mockServerConfig)).listen(7777, '127.0.0.1');
