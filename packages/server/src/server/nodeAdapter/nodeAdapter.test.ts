import request from 'supertest';
import { describe, expect, it } from 'vitest';

import { createMockServer, mock, rest } from '../../index';
import { nodeAdapter } from './nodeAdapter';

describe('nodeAdapter', () => {
  it('Should send the handler status, headers, separate cookies and body over HTTP', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.post('/users/:id', ({ request, body, params, setCookie, clearCookie }) => {
            const response = Response.json({ id: params.id, name: body.name }, { status: 201 });
            response.headers.set('X-Request-Id', request.headers.get('X-Request-Id')!);
            setCookie(response, 'token', 'new', { httpOnly: true });
            clearCookie(response, 'old');
            return response;
          })
        ]
      })
    );

    const response = await request(nodeAdapter(engine))
      .post('/users/42')
      .set('X-Request-Id', 'abc')
      .send({ name: 'John' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ id: '42', name: 'John' });
    expect(response.headers['x-request-id']).toBe('abc');
    expect(response.headers['set-cookie']).toEqual([
      'token=new; Path=/; HttpOnly',
      'old=; Max-Age=0; Path=/; Expires=Thu, 01 Jan 1970 00:00:00 GMT'
    ]);
  });

  it('Should delay an attachment and preserve its contents', async () => {
    const server = nodeAdapter(
      createMockServer(
        mock({
          configs: [
            rest.get('/download', async ({ setDelay, attachment }) => {
              await setDelay(40);
              const response = new Response('id,name\n1,John');
              attachment(response, 'users.csv');

              return response;
            })
          ]
        })
      )
    );

    const start = Date.now();
    const response = await request(server).get('/download');

    expect(Date.now() - start).toBeGreaterThanOrEqual(35);
    expect(response.headers['content-disposition']).toBe('attachment; filename="users.csv"');
    expect(response.text).toBe('id,name\n1,John');
  });

  it('Should leave the body undefined for an empty POST', async () => {
    const engine = createMockServer(
      mock({
        configs: [rest.post('/users', ({ body }) => Response.json({ empty: body === undefined }))]
      })
    );

    await request(nodeAdapter(engine)).post('/users').expect(200, { empty: true });
  });

  it('Should preserve a non-ASCII attachment filename over HTTP', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get('/download', ({ attachment }) => {
            const response = new Response('id,name');
            attachment(response, 'отчёт.csv');
            return response;
          })
        ]
      })
    );

    const response = await request(nodeAdapter(engine)).get('/download').expect(200);

    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="_____.csv"; filename*=UTF-8\'\'%D0%BE%D1%82%D1%87%D1%91%D1%82.csv'
    );

    expect(response.text).toBe('id,name');
  });

  it('Should return 500 when a handler throws', async () => {
    const engine = createMockServer(
      mock({
        configs: [
          rest.get('/users', () => {
            throw new Error('Failed to load users');
          })
        ]
      })
    );

    await request(nodeAdapter(engine)).get('/users').expect(500);
  });

  it('Should return 404 for unmatched requests and 400 for malformed JSON', async () => {
    const server = nodeAdapter(
      createMockServer(
        mock({ configs: [rest.post('/users', 'ok', { match: { body: { id: 1 } } })] })
      )
    );

    await request(server).get('/missing').expect(404);

    await request(server).post('/users').send({ id: 2 }).expect(404);

    await request(server).post('/users').type('json').send('{').expect(400);
  });
});
