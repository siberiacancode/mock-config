import { createMockServer, http, mock, startMockServer } from 'mock-config-server';

const COOKIE_NAME = 'auth-token';
export const mockServerConfig = mock({
  interceptors: [
    http.response.all((data, params) => {
      const path = params.request.path;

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
  ],
  configs: [
    {
      method: 'get',
      path: '/session',
      routes: [{ data: { id: 1, emoji: '🎉', role: 'admin' } }]
    },
    {
      method: 'post',
      path: '/logout',
      routes: [{ data: { id: 1, emoji: '🎉', role: 'admin' } }]
    },
    { method: 'post', path: '/signin', routes: [{ data: { success: true } }] }
  ]
});

createMockServer(mockServerConfig);
startMockServer(mockServerConfig);
