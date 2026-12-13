import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { WebSocket } from 'ws';

const packageDirectory = fileURLToPath(new URL('..', import.meta.url));
const cliPath = fileURLToPath(new URL('../dist/bin/bin.mjs', import.meta.url));

const getAvailablePort = async () => {
  const portFinder = createServer();
  portFinder.listen(0, '127.0.0.1');
  await once(portFinder, 'listening');

  const address = portFinder.address();
  assert.equal(typeof address, 'object');

  await new Promise((resolve) => portFinder.close(resolve));
  return address.port;
};

const startCli = (port) => {
  const cliProcess = spawn(
    process.execPath,
    [cliPath, '--config', 'test/fixtures/mock-server.config.ts', '--port', String(port)],
    {
      cwd: packageDirectory,
      stdio: ['ignore', 'pipe', 'pipe']
    }
  );

  let stderr = '';
  let stdout = '';
  cliProcess.stderr.on('data', (chunk) => (stderr += chunk));
  cliProcess.stdout.on('data', (chunk) => (stdout += chunk));

  return {
    cliProcess,
    getOutput: () => `stdout:\n${stdout}\nstderr:\n${stderr}`
  };
};

const stopCli = async (cliProcess) => {
  if (cliProcess.exitCode !== null || cliProcess.signalCode !== null) return;

  const exitPromise = once(cliProcess, 'exit');
  cliProcess.kill();
  await exitPromise;
};

const waitForServer = async (serverUrl, cliProcess, getOutput) => {
  const deadline = Date.now() + 10_000;
  let lastError;

  while (Date.now() < deadline) {
    if (cliProcess.exitCode !== null || cliProcess.signalCode !== null) {
      throw new Error(`CLI exited before the server started.\n${getOutput()}`);
    }

    try {
      return await fetch(`${serverUrl}/health`);
    } catch (error) {
      lastError = error;
      await delay(50);
    }
  }

  throw new Error(`CLI did not start within 10 seconds.\n${getOutput()}`, { cause: lastError });
};

const receive = async (client) => {
  const [message] = await once(client, 'message', { signal: AbortSignal.timeout(5000) });
  return JSON.parse(message.toString());
};

test('built CLI serves REST, GraphQL, WebSocket and subscriptions from one TypeScript config', async (t) => {
  const port = await getAvailablePort();
  const serverUrl = `http://127.0.0.1:${port}`;
  const { cliProcess, getOutput } = startCli(port);

  try {
    const healthResponse = await waitForServer(serverUrl, cliProcess, getOutput);

    assert.equal(healthResponse.status, 200);
    assert.deepEqual(await healthResponse.json(), { status: 'ok' });

    const graphqlResponse = await fetch(`${serverUrl}/graphql`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'query User($id: ID!) { user(id: $id) { id } }',
        variables: { id: '42' }
      })
    });

    assert.equal(graphqlResponse.status, 200);
    assert.deepEqual(await graphqlResponse.json(), { data: { user: { id: '42' } } });

    const wsUrl = `ws://127.0.0.1:${port}`;
    const wsClient = new WebSocket(`${wsUrl}/ws`);
    t.after(() => wsClient.terminate());
    await once(wsClient, 'open');

    wsClient.send(JSON.stringify({ echo: true }));
    assert.deepEqual(await receive(wsClient), { echo: true });

    const subscription = new WebSocket(`${wsUrl}/graphql`, 'graphql-transport-ws');
    t.after(() => subscription.terminate());
    await once(subscription, 'open');
    assert.equal(subscription.protocol, 'graphql-transport-ws');

    subscription.send(JSON.stringify({ type: 'connection_init' }));
    assert.deepEqual(await receive(subscription), { type: 'connection_ack' });

    subscription.send(
      JSON.stringify({
        id: '1',
        type: 'subscribe',
        payload: { query: 'subscription Health { status }' }
      })
    );
    assert.deepEqual(await receive(subscription), {
      id: '1',
      type: 'next',
      payload: { data: { status: 'ok' } }
    });

    const broadcast = receive(wsClient);
    const nextSubscriptionMessage = receive(subscription);

    const broadcastResponse = await fetch(`${serverUrl}/broadcast`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'updated' })
    });

    assert.equal(broadcastResponse.status, 204);
    assert.deepEqual(await broadcast, { event: 'updated' });

    // ✅ important: A leaked broadcast would arrive before the pong.
    subscription.send(JSON.stringify({ type: 'ping' }));
    assert.deepEqual(await nextSubscriptionMessage, { type: 'pong' });
  } finally {
    await stopCli(cliProcess);
  }
});
