import { createMockServer, mock, nodeAdapter, rest } from 'mock-config-server';

const COOKIE_NAME = 'auth-token';

export const mockServerConfig = mock(
  {
    interceptors: [
      rest.response.all((response, params) => {
        const path = new URL(params.request.url).pathname.replace(/\/+$/, '') || '/';

        if (path === '/session' && !params.cookies[COOKIE_NAME]) {
          return Response.json({ error: 'unauthorized' }, { status: 401 });
        }

        if (path === '/logout') params.clearCookie(response, COOKIE_NAME);

        if (path === '/signin') {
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
      rest.get('/session', { id: 1, emoji: '🎉', role: 'admin' }),
      rest.post('/logout', { id: 1, emoji: '🎉', role: 'admin' }),
      rest.post('/signin', { success: true })
    ]
  }
);

const engine = createMockServer(mockServerConfig);
const server = nodeAdapter(engine);

server.listen(3000);
