import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { LiveBridgeRelay } from './bridge';

describe('LiveBridgeRelay', () => {
  const servers: ReturnType<typeof createServer>[] = [];
  const relays: LiveBridgeRelay[] = [];

  afterEach(async () => {
    for (const r of relays.splice(0)) r.closeAll();
    for (const s of servers.splice(0)) {
      await new Promise<void>(resolve => s.close(() => resolve()));
    }
  });

  async function startBridge() {
    const relay = new LiveBridgeRelay();
    relays.push(relay);
    const server = createServer(async (req, res) => {
      if (await relay.handle(req, res)) return;
      res.writeHead(404).end();
    });
    servers.push(server);
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    return { relay, baseUrl: `http://127.0.0.1:${port}` };
  }

  it('reports disconnected and returns 503 when no browser tab is attached', async () => {
    const { baseUrl } = await startBridge();
    const statusRes = await fetch(`${baseUrl}/api/bridge/status`);
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toMatchObject({ connected: false, sessionId: null });

    const rpcRes = await fetch(`${baseUrl}/api/bridge/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method: 'get_scene_info' }),
    });
    expect(rpcRes.status).toBe(503);
    const body = (await rpcRes.json()) as { ok: boolean; error: string };
    expect(body.ok).toBe(false);
    expect(body.error).toContain('No live Kerros browser tab');
  });

  it('forwards RPC calls over SSE to a connected browser client and returns its reply', async () => {
    const { baseUrl } = await startBridge();
    const abort = new AbortController();
    const sse = await fetch(`${baseUrl}/api/bridge/events`, { signal: abort.signal });
    expect(sse.status).toBe(200);

    const reader = sse.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    // Wait for initial `connected` event
    while (!buffer.includes('event: connected')) {
      const { value } = await reader.read();
      buffer += decoder.decode(value, { stream: true });
    }

    const status = (await (await fetch(`${baseUrl}/api/bridge/status`)).json()) as { connected: boolean };
    expect(status.connected).toBe(true);

    // Fire an RPC call concurrently while reading the SSE stream
    const rpcPromise = fetch(`${baseUrl}/api/bridge/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method: 'execute_dsl', params: { source: 'floor g { room a at (0,0) size 4x4 }' } }),
    });

    while (!buffer.includes('event: rpc')) {
      const { value } = await reader.read();
      buffer += decoder.decode(value, { stream: true });
    }
    const match = buffer.match(/event: rpc\ndata: (.+)\n/);
    expect(match).toBeTruthy();
    const req = JSON.parse(match![1]) as { id: string; method: string; params: { source: string } };
    expect(req.method).toBe('execute_dsl');

    // Reply back from simulated browser tab
    const replyRes = await fetch(`${baseUrl}/api/bridge/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: req.id,
        ok: true,
        result: { ok: true, spaceCount: 1 },
        clientInfo: { projectName: 'Live Plan' },
      }),
    });
    expect(replyRes.status).toBe(200);

    const rpcRes = await rpcPromise;
    expect(rpcRes.status).toBe(200);
    expect(await rpcRes.json()).toMatchObject({ ok: true, result: { ok: true, spaceCount: 1 } });

    abort.abort();
  });
});
