import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createMockServer, mock, rest } from '../../index';
import { createFileReader, statFile } from './helpers';
import { nodeAdapter } from './nodeAdapter';

describe('file responses', () => {
  let directory: string;

  beforeEach(() => {
    directory = fs.mkdtempSync('mock-files-');
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });

  it.each(['/assets/data.bin', '/download', '/poll'])(
    'Should stream %s in chunks and stop reading on disconnect',
    async (url) => {
      const file = path.join(directory, 'data.bin');
      const size = 1024 * 1024;
      fs.writeFileSync(file, new Uint8Array(size).fill(42));

      const config = mock(
        { staticPath: { prefix: '/assets', path: `/${directory}` } },
        {
          configs: [
            rest.get('/download', rest.file(file)),
            rest.get('/poll', rest.polling([{ file }]))
          ]
        }
      );
      const engine = createMockServer(config);

      const controller = new AbortController();
      const download = new Request(`http://localhost${url}`, { signal: controller.signal });
      const response = await engine.handleRequest(download, {
        readFile: createFileReader(controller.signal),
        statFile
      });

      const reader = response.body!.getReader();
      const { value } = await reader.read();
      expect(value?.[0]).toBe(42);
      expect(value?.byteLength).toBeLessThan(size);

      controller.abort();
      await expect(reader.closed).rejects.toMatchObject({ name: 'AbortError' });
    }
  );

  it('Should handle a disconnect while the file is opening', async () => {
    const file = path.join(directory, 'data.txt');
    fs.writeFileSync(file, 'data');
    const controller = new AbortController();
    const pending = createFileReader(controller.signal)(file);
    controller.abort();

    const body = await pending;
    await expect(body!.getReader().read()).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('Should revalidate streamed JSON downloads', async () => {
    const file = path.join(directory, 'data.json');
    const data = { value: 'x'.repeat(256 * 1024) };
    fs.writeFileSync(file, JSON.stringify(data));
    const server = nodeAdapter(
      createMockServer(mock({ configs: [rest.get('/data', rest.file(file))] }))
    );

    const first = await request(server).get('/data').expect(200, data);
    await request(server).get('/data').set('If-None-Match', first.headers.etag).expect(304, '');
  });

  it('Should serve relative and absolute downloads and return 404 for missing files', async () => {
    const filename = path.join(directory, 'report.txt');
    fs.writeFileSync(filename, 'content');

    const server = nodeAdapter(
      createMockServer(
        mock({
          configs: [
            rest.get('/relative', rest.file(filename)),
            rest.get('/absolute', rest.file(path.resolve(filename))),
            rest.get('/directory', rest.file(directory)),
            rest.get('/missing', rest.file(path.join(directory, 'missing.txt')))
          ]
        })
      )
    );

    for (const url of ['/relative', '/absolute']) {
      await request(server)
        .get(url)
        .expect(200, 'content')
        .expect('Content-Type', 'text/plain')
        .expect('Content-Disposition', 'attachment; filename="report.txt"');
    }

    await request(server).get('/missing').expect(404);
    await request(server).get('/directory').expect(404);
  });

  it('Should serve static files under the server base URL and restrict them to their mount', async () => {
    const root = path.join(directory, 'public');
    fs.mkdirSync(root);
    fs.writeFileSync(path.join(root, 'hello world.json'), '{"ok":true}');
    fs.writeFileSync(path.join(directory, 'private.txt'), 'secret');

    const server = nodeAdapter(
      createMockServer(
        mock(
          {
            baseUrl: '/api',
            staticPath: ['/missing', { prefix: '/assets', path: `/${directory}/public` }]
          },
          { configs: [rest.get('/assets/fallback', 'ok')] }
        )
      )
    );

    const response = await request(server)
      .get('/api/assets/hello%20world.json')
      .expect(200, { ok: true });

    expect(response.headers['content-type']).toBe('application/json');
    expect(response.headers['content-disposition']).toBeUndefined();

    await request(server).get('/api/assets/fallback').expect(200, '"ok"');

    await request(server).get('/api/assets/missing.txt').expect(404);
    await request(server).get('/api/assets/..%2fprivate.txt').expect(404);
    await request(server).get('/assets/hello%20world.json').expect(404);
  });

  describe('static directory indexes', () => {
    let filename: string;
    let server: ReturnType<typeof nodeAdapter>;

    beforeEach(() => {
      fs.mkdirSync(path.join(directory, 'docs'));
      filename = path.join(directory, 'docs/index.html');
      fs.writeFileSync(filename, '0123456789');

      const config = mock(
        { staticPath: `/${directory}` },
        { configs: [rest.get('/docs', 'fallback')] }
      );
      server = nodeAdapter(createMockServer(config));
    });

    it('Should redirect to the index before trying the REST route', async () => {
      await request(server).get('/docs').expect(301).expect('Location', '/docs/');
      await request(server).get('/docs?lang=en').expect(301).expect('Location', '/docs/?lang=en');
      await request(server).get('/docs/').expect(200, '0123456789');
    });

    it.each([
      ['bytes=2-4', '234', 'bytes 2-4/10'],
      ['bytes=-2', '89', 'bytes 8-9/10'],
      ['bytes=7-', '789', 'bytes 7-9/10']
    ])('Should serve %s from the index', async (range, body, contentRange) => {
      await request(server)
        .get('/docs/index.html')
        .set('Range', range)
        .expect(206, body)
        .expect('Content-Range', contentRange)
        .expect('Content-Length', String(body.length));
    });

    it('Should reject ranges that start beyond the last byte', async () => {
      await request(server)
        .get('/docs/')
        .set('Range', 'bytes=10-')
        .expect(416)
        .expect('Content-Range', 'bytes */10');
    });

    it('Should revalidate the index even when its size stays the same', async () => {
      const first = await request(server).get('/docs/').expect(200, '0123456789');
      const tag = first.headers.etag;
      expect(tag).toBeTruthy();
      await request(server).get('/docs/').set('If-None-Match', tag).expect(304, '');

      fs.writeFileSync(filename, 'abcdefghij');
      const changed = await request(server)
        .get('/docs/')
        .set('If-None-Match', tag)
        .expect(200, 'abcdefghij');
      expect(changed.headers.etag).not.toBe(tag);
    });
  });

  it('Should explain when the runtime cannot read files', async () => {
    const download = createMockServer(
      mock({ configs: [rest.get('/file', rest.file('report.txt'))] })
    );
    const assets = createMockServer(mock({ staticPath: '/public' }));

    for (const engine of [download, assets]) {
      await expect(engine.handleRequest(new Request('http://localhost/file'))).rejects.toThrow(
        'does not support reading files'
      );
    }
  });
});
