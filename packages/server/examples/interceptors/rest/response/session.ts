import { mock, rest, startMockServer } from 'mock-config-server';

const COOKIE_NAME = 'auth-token';

export const mockServerConfig = mock(
  {
    interceptors: [
      rest.response.all((data, params) => {
        const path = params.request.path.replace(/\/+$/, '') || '/';

        if (path === '/session' && !params.getCookie(COOKIE_NAME)) {
          params.setStatusCode(401);
          return { error: 'unauthorized' };
        }

        if (path === '/logout') params.clearCookie(COOKIE_NAME);

        if (path === '/signin') {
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
      rest.get('/session', { id: 1, emoji: '🎉', role: 'admin' }),
      rest.post('/logout', { id: 1, emoji: '🎉', role: 'admin' }),
      rest.post('/signin', { success: true })
    ]
  }
);

startMockServer(mockServerConfig);
