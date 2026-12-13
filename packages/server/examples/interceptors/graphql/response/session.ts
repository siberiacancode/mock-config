import { graphql, mock, startMockServer } from 'mock-config-server';

const COOKIE_NAME = 'auth-token';

export const mockServerConfig = mock(
  {
    interceptors: [
      graphql.response.query((response, params) => {
        const operationName =
          params.body?.operationName ??
          params.body?.query?.match(/(?:query|mutation)\s+(\w+)/)?.[1];

        if (operationName === 'GetSession' && !params.cookies[COOKIE_NAME]) {
          return Response.json({ data: { error: 'unauthorized' } }, { status: 401 });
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

startMockServer(mockServerConfig);
