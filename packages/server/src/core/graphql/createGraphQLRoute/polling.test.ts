import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MockServerEngine } from '@/utils/types';

import { createMockServer, graphql, mock } from '../../../index';

const send = (engine: MockServerEngine) =>
  engine.handleRequest(new Request('http://localhost/?query=query%20Count%20%7Bcount%7D'));

describe('GraphQL polling and generators', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('Should return 404 for empty polling', async () => {
    const engine = createMockServer(
      mock({ configs: [graphql.query('Count', graphql.polling([]))] })
    );

    expect((await send(engine)).status).toBe(404);
  });

  it('Should cycle through objects and handlers independently in each engine', async () => {
    const handler = vi.fn(({ variables }) => Response.json({ data: { count: 2, variables } }));
    const config = mock({
      configs: [
        graphql.query('Count', graphql.polling([{ response: { data: { count: 1 } } }, { handler }]))
      ]
    });

    const first = createMockServer(config);
    const second = createMockServer(config);
    expect(await (await send(first)).json()).toEqual({ data: { count: 1 } });
    expect(await (await send(second)).json()).toEqual({ data: { count: 1 } });
    expect(await (await send(first)).json()).toEqual({ data: { count: 2, variables: {} } });
    expect(await (await send(first)).json()).toEqual({ data: { count: 1 } });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ request: expect.any(Request), variables: {} })
    );
  });

  it('Should advance once when the timer expires, regardless of request count', async () => {
    vi.useFakeTimers();
    const engine = createMockServer(
      mock({
        configs: [
          graphql.query(
            'Count',
            graphql.polling([
              { response: { data: { count: 1 } }, time: 2000 },
              { response: { data: { count: 2 } } },
              { response: { data: { count: 3 } } }
            ])
          )
        ]
      })
    );

    expect(await (await send(engine)).json()).toEqual({ data: { count: 1 } });
    vi.advanceTimersByTime(1000);
    expect(await (await send(engine)).json()).toEqual({ data: { count: 1 } });
    expect(await (await send(engine)).json()).toEqual({ data: { count: 1 } });
    vi.advanceTimersByTime(1000);
    expect(await (await send(engine)).json()).toEqual({ data: { count: 2 } });
    expect(await (await send(engine)).json()).toEqual({ data: { count: 3 } });
  });

  it('Should preserve the generator return value and restart separately for each engine', async () => {
    const config = mock({
      configs: [
        graphql.query('Count', function* ({ request }) {
          const next = yield Response.json({ data: { count: 1, method: request.method } });
          return Promise.resolve(
            Response.json({ data: { count: 2, method: next.request.method } })
          );
        })
      ]
    });

    const first = createMockServer(config);
    const second = createMockServer(config);
    expect(await (await send(first)).json()).toEqual({ data: { count: 1, method: 'GET' } });
    expect(await (await send(second)).json()).toEqual({ data: { count: 1, method: 'GET' } });
    expect(await (await send(first)).json()).toEqual({ data: { count: 2, method: 'GET' } });
    expect(await (await send(first)).json()).toEqual({ data: { count: 1, method: 'GET' } });
  });
});
