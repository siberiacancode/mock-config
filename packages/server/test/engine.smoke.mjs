import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const loadEngine = async () => {
  const { outputFiles } = await build({
    absWorkingDir: import.meta.dirname,
    entryPoints: ['./fixtures/engine.mjs'],
    platform: 'browser',
    bundle: true,
    globalName: 'fixture',
    write: false
  });

  const runtime = {
    AbortController,
    Blob,
    Headers,
    ReadableStream,
    Request,
    Response,
    TextDecoder,
    TextEncoder,
    URL,
    btoa,
    clearTimeout,
    crypto,
    setTimeout
  };

  const [bundle] = outputFiles;
  runInNewContext(bundle.text, runtime);
  return runtime.fixture.engine;
};

test('The public engine runs with Web APIs and no Node.js globals', async () => {
  const engine = await loadEngine();
  const get = (path, options) =>
    engine.handleRequest(new Request(`https://example.test${path}`), options);

  const users = await get('/users?filter[id]=2');
  assert.deepEqual(await users.json(), { filter: { id: '2' } });
  assert.ok(users.headers.has('ETag'));

  const query = new URLSearchParams({ query: 'query Viewer { id }' });
  const viewer = await get(`/?${query}`);
  assert.deepEqual(await viewer.json(), { data: { id: 1 } });

  const file = await get('/assets/hello.txt', {
    readFile: (path) => (path === 'files/hello.txt' ? new TextEncoder().encode('hello') : null)
  });
  assert.equal(await file.text(), 'hello');

  const messages = [];
  const events = engine.handleConnection(new Request('https://example.test/'), {
    send: (message) => messages.push(message),
    close: assert.fail
  });
  await events.onMessage('ping');
  assert.deepEqual(messages, ['ping']);
  await events.onClose(1000, 'done');
});
