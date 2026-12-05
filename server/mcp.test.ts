import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { KerrosMcpServer } from './mcp';
import { DSL_TEMPLATES, parseExport } from '../src/schema';

describe('KerrosMcpServer', () => {
  it('handles initialize, tools/list, and resources/read', async () => {
    const mcp = new KerrosMcpServer();
    const init = await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    expect(init?.result).toMatchObject({ serverInfo: { name: 'kerros-mcp' } });

    const tools = await mcp.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const toolNames = ((tools?.result as { tools: { name: string }[] }).tools ?? []).map(t => t.name);
    expect(toolNames).toEqual(
      expect.arrayContaining([
        'get_bridge_status',
        'describe_dsl',
        'get_dsl',
        'execute_dsl',
        'apply_mutations',
        'get_scene_info',
        'render_view',
      ]),
    );

    const spec = await mcp.handleMessage({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'describe_dsl', arguments: { topic: 'all' } },
    });
    const specPayload = JSON.parse((spec?.result as { content: { text: string }[] }).content[0].text);
    expect(specPayload.enums.exteriorPresets).toContain('limestone');
    expect(specPayload.roofs.primitives.length).toBeGreaterThanOrEqual(3);

    const ref = await mcp.handleMessage({
      jsonrpc: '2.0',
      id: 3,
      method: 'resources/read',
      params: { uri: 'kerros://dsl/reference' },
    });
    const text = (ref?.result as { contents: { text: string }[] }).contents[0].text;
    expect(text).toContain('Kerros Floorplan DSL Reference');
  });

  it('compiles DSL, persists portable JSON, inspects, and renders SVG in headless mode', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'kerros-mcp-'));
    const filePath = join(dir, 'plan.json');
    try {
      const mcp = new KerrosMcpServer({ filePath });

      const execRes = await mcp.handleMessage({
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/call',
        params: { name: 'execute_dsl', arguments: { source: DSL_TEMPLATES.studio.source } },
      });
      const payload = JSON.parse((execRes?.result as { content: { text: string }[] }).content[0].text);
      expect(payload.mode).toBe('headless');
      expect(payload.ok).toBe(true);
      expect(payload.description.spaceCount).toBe(3);
      expect(payload.lint).toEqual([]);

      // File persisted as valid Kerros portable JSON
      const saved = parseExport(await readFile(filePath, 'utf8'));
      expect(saved.project.name).toBe('Open Loft');

      // get_dsl returns the source
      const dslRes = await mcp.handleMessage({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: { name: 'get_dsl', arguments: {} },
      });
      const dslPayload = JSON.parse((dslRes?.result as { content: { text: string }[] }).content[0].text);
      expect(dslPayload.source).toContain('project "Open Loft"');

      // render_view returns valid SVG
      const svgRes = await mcp.handleMessage({
        jsonrpc: '2.0',
        id: 12,
        method: 'tools/call',
        params: { name: 'render_view', arguments: { format: 'svg', width: 800 } },
      });
      const svg = (svgRes?.result as { content: { text: string }[] }).content[0].text;
      expect(svg).toContain('<svg');
      expect(svg).toContain('Studio');

      // apply_mutations modifies the persisted project atomically
      const mutRes = await mcp.handleMessage({
        jsonrpc: '2.0',
        id: 13,
        method: 'tools/call',
        params: {
          name: 'apply_mutations',
          arguments: { mutations: [{ kind: 'patchProject', set: { name: 'Renamed Loft' } }] },
        },
      });
      const mutPayload = JSON.parse((mutRes?.result as { content: { text: string }[] }).content[0].text);
      expect(mutPayload.ok).toBe(true);
      expect(mutPayload.description.name).toBe('Renamed Loft');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
