import { graphql, mock, rest, ws } from '../..';
import { healthResponse } from './health-response';

export default mock(
  {
    configs: [
      rest.get('/health', healthResponse),
      rest.post('/broadcast', ({ body, broadcast }) => {
        broadcast(body);
        return new Response(null, { status: 204 });
      })
    ]
  },
  {
    baseUrl: '/graphql',
    configs: [
      graphql.query('User', ({ variables }) =>
        Response.json({ data: { user: { id: variables.id } } })
      ),
      graphql.subscription('Health', { data: healthResponse })
    ]
  },
  {
    baseUrl: '/ws',
    configs: [ws.message(({ connection, raw }) => connection.send(raw))]
  }
);
