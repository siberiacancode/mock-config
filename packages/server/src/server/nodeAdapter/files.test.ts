import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { createMockServer, mock, rest } from '../../index';
import { nodeAdapter } from './nodeAdapter';

describe('file responses', () => {
  let directory: string;

  beforeEach(() => {
    directory = fs.mkdtempSync('mock-files-');
  });

  afterEach(() => {
    fs.rmSync(directory, { recursive: true, force: true });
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
