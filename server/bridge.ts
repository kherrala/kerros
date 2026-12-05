import type { IncomingMessage, ServerResponse } from 'node:http';
import { randomUUID } from 'node:crypto';

export interface BridgeRpcRequest {
  id: string;
  method: string;
  params?: Record<string, unknown>;
}

export interface BridgeRpcReply {
  id: string;
  ok: boolean;
  result?: unknown;
  error?: string;
}

interface PendingCall {
  resolve: (reply: BridgeRpcReply) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface ActiveSession {
  id: string;
  res: ServerResponse;
  keepalive: ReturnType<typeof setInterval>;
  connectedAt: string;
  clientInfo?: Record<string, unknown>;
}

const json = (res: ServerResponse, status: number, body: object) => {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
};

async function readJsonBody(req: IncomingMessage, maxBytes = 8 * 1024 * 1024): Promise<unknown> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('Request payload too large.');
    chunks.push(Buffer.from(chunk));
  }
  const text = Buffer.concat(chunks).toString('utf8');
  return text ? JSON.parse(text) : {};
}

/**
 * Local SSE + HTTP POST bidirectional RPC bridge between an open Kerros browser editor tab
 * and an external MCP server or CLI tool.
 */
export class LiveBridgeRelay {
  private session: ActiveSession | null = null;
  private pending = new Map<string, PendingCall>();

  status() {
    return {
      connected: this.session !== null,
      sessionId: this.session?.id ?? null,
      connectedAt: this.session?.connectedAt ?? null,
      clientInfo: this.session?.clientInfo ?? null,
    };
  }

  /** Send an RPC call to the currently connected browser editor tab and await its reply. */
  call(method: string, params: Record<string, unknown> = {}, timeoutMs = 15_000): Promise<BridgeRpcReply> {
    const active = this.session;
    if (!active) {
      return Promise.resolve({
        id: '',
        ok: false,
        error: 'No live Kerros browser tab is connected to the MCP bridge. Open Code Mode and enable "MCP bridge".',
      });
    }
    const id = randomUUID();
    const payload: BridgeRpcRequest = { id, method, params };
    return new Promise<BridgeRpcReply>(resolve => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ id, ok: false, error: `Bridge call '${method}' timed out after ${timeoutMs} ms.` });
      }, timeoutMs);
      this.pending.set(id, { resolve, timer });
      try {
        active.res.write(`event: rpc\ndata: ${JSON.stringify(payload)}\n\n`);
      } catch {
        clearTimeout(timer);
        this.pending.delete(id);
        this.detach(active.id);
        resolve({ id, ok: false, error: 'Browser bridge connection dropped while sending RPC.' });
      }
    });
  }

  private detach(sessionId: string) {
    if (!this.session || this.session.id !== sessionId) return;
    clearInterval(this.session.keepalive);
    try {
      this.session.res.end();
    } catch {
      // ignore closed socket
    }
    this.session = null;
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.resolve({ id, ok: false, error: 'Browser tab disconnected from MCP bridge.' });
    }
    this.pending.clear();
  }

  closeAll() {
    if (this.session) this.detach(this.session.id);
  }

  /** Handle `/api/bridge/*` HTTP requests. Returns true if handled, false otherwise. */
  async handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const url = new URL(req.url || '/', 'http://localhost');
    const path = url.pathname;
    if (!path.startsWith('/api/bridge')) return false;

    if (req.method === 'GET' && path === '/api/bridge/status') {
      json(res, 200, this.status());
      return true;
    }

    if (req.method === 'GET' && path === '/api/bridge/events') {
      // Replace any previous stale browser tab session cleanly
      if (this.session) this.detach(this.session.id);

      const sessionId = randomUUID();
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      });
      res.write(`event: connected\ndata: ${JSON.stringify({ sessionId })}\n\n`);

      const keepalive = setInterval(() => {
        try {
          res.write(': keepalive\n\n');
        } catch {
          this.detach(sessionId);
        }
      }, 15_000);

      this.session = {
        id: sessionId,
        res,
        keepalive,
        connectedAt: new Date().toISOString(),
      };

      req.on('close', () => this.detach(sessionId));
      return true;
    }

    if (req.method === 'POST' && path === '/api/bridge/reply') {
      try {
        const body = (await readJsonBody(req)) as BridgeRpcReply & { clientInfo?: Record<string, unknown> };
        if (body.clientInfo && this.session) {
          this.session.clientInfo = body.clientInfo;
        }
        const pending = body.id ? this.pending.get(body.id) : undefined;
        if (pending) {
          clearTimeout(pending.timer);
          this.pending.delete(body.id);
          pending.resolve({
            id: body.id,
            ok: Boolean(body.ok),
            result: body.result,
            error: body.error,
          });
        }
        json(res, 200, { accepted: true });
      } catch (e) {
        json(res, 400, { error: e instanceof Error ? e.message : 'Invalid bridge reply.' });
      }
      return true;
    }

    if (req.method === 'POST' && path === '/api/bridge/rpc') {
      try {
        const body = (await readJsonBody(req)) as { method?: string; params?: Record<string, unknown>; timeoutMs?: number };
        if (!body.method || typeof body.method !== 'string') {
          json(res, 400, { ok: false, error: 'Missing RPC method name.' });
          return true;
        }
        const reply = await this.call(body.method, body.params ?? {}, body.timeoutMs ?? 15_000);
        json(res, reply.ok ? 200 : this.session ? 422 : 503, reply);
      } catch (e) {
        json(res, 400, { ok: false, error: e instanceof Error ? e.message : 'Invalid bridge RPC request.' });
      }
      return true;
    }

    json(res, 404, { error: 'Unknown bridge endpoint.' });
    return true;
  }
}
