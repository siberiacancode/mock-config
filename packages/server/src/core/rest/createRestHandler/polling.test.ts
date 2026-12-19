import { afterEach, describe, expect, it, vi } from 'vitest';

import { createMockServer, mock, rest } from '../../../index';

describe('REST polling', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const request = new Request('http://localhost/jobs/123');

  it('Should return 404 for an empty queue', async () => {
    const engine = createMockServer(mock({ configs: [rest.get('/jobs/:id', rest.polling([]))] }));

    const response = await engine.handleRequest(request);

    expect(response.status).toBe(404);
  });

  it('Should cycle through data, handlers and files independently for each engine', async () => {
    const handler = vi.fn(async ({ params }) => Response.json(params, { status: 201 }));
    const config = mock({
      configs: [
        rest.get(
          '/jobs/:id',
          rest.polling([{ response: 'pending' }, { handler }, { file: 'result.txt' }])
        )
      ]
    });
    const first = createMockServer(config);
    const second = createMockServer(config);

    const firstResponse = await first.handleRequest(request);

    expect(await firstResponse.json()).toBe('pending');

    const handlerResponse = await first.handleRequest(request);

    expect(handlerResponse.status).toBe(201);
    expect(await handlerResponse.json()).toStrictEqual({ id: '123' });
    expect(handler).toHaveBeenCalledTimes(1);

    const secondEngineResponse = await second.handleRequest(request);

    expect(await secondEngineResponse.json()).toBe('pending');

    const fileResponse = await first.handleRequest(request, {
      readFile: () => new TextEncoder().encode('done')
    });

    expect(await fileResponse.text()).toBe('done');
    expect(fileResponse.headers.get('Content-Disposition')).toBe(
      'attachment; filename="result.txt"'
    );

    const wrappedResponse = await first.handleRequest(request);

    expect(await wrappedResponse.json()).toBe('pending');
  });

  it('Should advance only once after the first request starts the timer', async () => {
    vi.useFakeTimers();

    const engine = createMockServer(
      mock({
        configs: [
          rest.get(
            '/jobs/:id',
            rest.polling([
              { response: 'first', time: 2000 },
              { response: 'second' },
              { response: 'third' }
            ])
          )
        ]
      })
    );

    const initialResponse = await engine.handleRequest(request);

    expect(await initialResponse.json()).toBe('first');

    vi.advanceTimersByTime(1000);

    const midTimerFirst = await engine.handleRequest(request);
    const midTimerSecond = await engine.handleRequest(request);

    expect(await midTimerFirst.json()).toBe('first');
    expect(await midTimerSecond.json()).toBe('first');

    vi.advanceTimersByTime(1000);

    const secondResponse = await engine.handleRequest(request);
    const thirdResponse = await engine.handleRequest(request);

    expect(await secondResponse.json()).toBe('second');
    expect(await thirdResponse.json()).toBe('third');
  });
});
