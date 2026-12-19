import { build } from 'esbuild';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

test('The public engine runs with Web APIs and no Node.js globals', async () => {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('./fixtures/engine.ts', import.meta.url))],
    platform: 'browser',
    bundle: true,
    globalName: 'api',
    write: false
  });

  const { engine } = runInNewContext(`${outputFiles[0].text}\napi`, {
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
  });

  const get = (path, options) =>
    engine.handleRequest(new Request(`https://example.test${path}`), options);

  const users = await get('/users?filter[id]=2');
  assert.deepEqual(await users.json(), { filter: { id: '2' } });
  assert.ok(users.headers.has('ETag'));

  const viewer = await get('/?query=query%20Viewer%20%7Bid%7D');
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
