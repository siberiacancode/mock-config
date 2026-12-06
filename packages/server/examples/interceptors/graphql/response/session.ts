import { graphql, mock, startMockServer } from 'mock-config-server';

const COOKIE_NAME = 'auth-token';

export const mockServerConfig = mock(
  {
    interceptors: [
      graphql.response.query((data, params) => {
        const operationName =
          params.request.body?.operationName ??
          params.request.body?.query?.match(/(?:query|mutation)\s+(\w+)/)?.[1];

        if (operationName === 'GetSession' && !params.getCookie(COOKIE_NAME)) {
          params.setStatusCode(401);
          return { data: { error: 'unauthorized' } };
        }

        if (operationName === 'Logout') params.clearCookie(COOKIE_NAME);

        if (operationName === 'SignIn') {
          params.setCookie(COOKIE_NAME, 'mock-config-token', {
            maxAge: 3600,
            sameSite: true,
            secure: true
          });
        }

        return data;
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
