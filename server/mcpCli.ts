import { createInterface } from 'node:readline';
import { KerrosMcpServer, type JsonRpcRequest } from './mcp';

function parseArgs(argv: string[]) {
  let bridgeUrl: string | undefined = process.env.KERROS_BRIDGE_URL || 'http://127.0.0.1:3001';
  let filePath: string | undefined = process.env.KERROS_MCP_FILE;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--bridge' && argv[i + 1]) {
      bridgeUrl = argv[++i];
    } else if (arg === '--no-bridge') {
      bridgeUrl = undefined;
    } else if (arg === '--file' && argv[i + 1]) {
      filePath = argv[++i];
    }
  }
  return { bridgeUrl, filePath };
}

const server = new KerrosMcpServer(parseArgs(process.argv.slice(2)));
const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });

rl.on('line', async line => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req: JsonRpcRequest;
  try {
    req = JSON.parse(trimmed) as JsonRpcRequest;
  } catch {
    process.stdout.write(
      `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } })}\n`,
    );
    return;
  }
  const res = await server.handleMessage(req);
  if (res) {
    process.stdout.write(`${JSON.stringify(res)}\n`);
  }
});
