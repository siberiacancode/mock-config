import { afterEach, describe, expect, it, vi } from 'vitest';

import type { MockServerEngine } from '@/utils/types';

import { createMockServer, graphql, mock } from '../../../index';

const send = (engine: MockServerEngine, variables = {}) => {
  const url = new URL('http://localhost/');
  url.searchParams.set('query', 'query Count {count}');
  url.searchParams.set('variables', JSON.stringify(variables));
  return engine.handleRequest(new Request(url));
};

describe('GraphQL polling and generators', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('Should return an inline response with a polling key unchanged', async () => {
    const response = {
      data: { count: 1 },
      polling: [{ response: { data: { count: 2 } } }]
    };
    const engine = createMockServer(mock({ configs: [graphql.query('Count', response)] }));

    expect(await (await send(engine)).json()).toStrictEqual(response);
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
    expect(await (await send(first, { id: 7 })).json()).toEqual({
      data: { count: 2, variables: { id: 7 } }
    });
    expect(await (await send(first)).json()).toEqual({ data: { count: 1 } });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith(
      expect.objectContaining({ request: expect.any(Request), variables: { id: 7 } })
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
        graphql.query('Count', function* ({ variables }) {
          const next = yield Response.json({ data: { count: 1, id: variables.id } });
          return Promise.resolve(Response.json({ data: { count: 2, id: next.variables.id } }));
        })
      ]
    });

    const first = createMockServer(config);
    const second = createMockServer(config);
    expect(await (await send(first, { id: 1 })).json()).toEqual({ data: { count: 1, id: 1 } });
    expect(await (await send(second, { id: 2 })).json()).toEqual({ data: { count: 1, id: 2 } });
    expect(await (await send(first, { id: 3 })).json()).toEqual({ data: { count: 2, id: 3 } });
    expect(await (await send(first, { id: 4 })).json()).toEqual({ data: { count: 1, id: 4 } });
  });
});
