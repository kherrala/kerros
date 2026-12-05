import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import {
  applyMutations,
  compileDsl,
  describeDsl,
  describeProject,
  DSL_REFERENCE,
  DSL_SPEC_TOPICS,
  DSL_TEMPLATES,
  emptyProject,
  exportArchitecturalDxf,
  exportArchitecturalPdf,
  exportArchitecturalSvg,
  geoOrigin,
  lintProject,
  parseExport,
  projectToDsl,
  type DslSpecTopic,
  type Mutation,
  type ProjectDocument,
} from '../src/schema';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface KerrosMcpOptions {
  /** Base URL of the local Kerros bridge server, e.g. 'http://127.0.0.1:3001'. */
  bridgeUrl?: string;
  /** Optional portable JSON file path for headless mode persistence. */
  filePath?: string;
}

const MCP_TOOLS = [
  {
    name: 'get_bridge_status',
    description:
      'Check whether a live Kerros browser editor tab is connected to the MCP bridge, or if the server is operating in headless mode.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'describe_dsl',
    description:
      'Discover Kerros Floorplan DSL primitives, syntax clauses, valid runtime enums (exterior presets, materials, fixture/stair models, object kinds, lint codes), and starter templates without needing resources/read.',
    inputSchema: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          enum: [...DSL_SPEC_TOPICS],
          description: "Section to inspect (default 'overview'; use 'enums' for valid material/model/preset lists, 'all' for full catalog).",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_dsl',
    description:
      'Read the current Floorplan DSL source (or decompile the active Kerros ProjectDocument into DSL).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'execute_dsl',
    description:
      'Compile Kerros Floorplan DSL source, validate it atomically, and recreate the building (live in the open browser editor if connected, otherwise in headless mode). Returns diagnostics, semantic room/area summary, and advisory lint warnings.',
    inputSchema: {
      type: 'object',
      properties: {
        source: { type: 'string', description: 'Complete Kerros DSL source code (see kerros://dsl/reference).' },
        floorId: { type: ['string', 'null'], description: 'Optional floor ID (or null for outdoor site) to focus after rebuild.' },
        basemap: { type: 'string', enum: ['plan', 'map'], description: "Set 'plan' for clean neutral ground without city buildings, or 'map' for the real basemap." },
        stack: { type: 'boolean', description: 'Optional: show all floors stacked in 3D.' },
      },
      required: ['source'],
      additionalProperties: false,
    },
  },
  {
    name: 'apply_mutations',
    description:
      'Apply surgical atomic Kerros Mutation[] operations without regenerating the entire plan from DSL.',
    inputSchema: {
      type: 'object',
      properties: {
        mutations: { type: 'array', items: { type: 'object' }, description: 'Array of Kerros Mutation objects.' },
      },
      required: ['mutations'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_scene_info',
    description:
      'Return structured semantic metadata for the current building (floors, net room areas, adjacencies, reachability graph, vertical circulation, and advisory lint warnings).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'render_view',
    description:
      'Export a dimensioned architectural blueprint SVG, a print-ready vector architectural PDF (ISO A3/A4/A2 landscape with exact metric scale, one page per floor), an AutoCAD R12 DXF drawing, or capture a live 2D/3D PNG viewport screenshot from the connected Kerros browser tab.',
    inputSchema: {
      type: 'object',
      properties: {
        format: {
          type: 'string',
          enum: ['svg', 'pdf', 'dxf', 'png'],
          description: 'Output format: architectural blueprint svg (default), vector pdf, AutoCAD R12 dxf, or live browser png.',
        },
        paperSize: { type: 'string', enum: ['A4', 'A3', 'A2'], description: 'For PDF: ISO landscape paper size (default A3).' },
        savePath: { type: 'string', description: 'Optional local file path to save the exported SVG/PDF/DXF directly to disk.' },
        mode: { type: 'string', enum: ['2d', '3d', 'walk'], description: 'Optional viewport mode when capturing from the live browser tab.' },
        basemap: { type: 'string', enum: ['plan', 'map'], description: "Optional basemap mode ('plan' for clean neutral ground, 'map' for real map)." },
        stack: { type: 'boolean', description: 'Optional: toggle 3D stacked floors before capturing.' },
        floorId: { type: ['string', 'null'], description: 'Optional floor ID to export or display.' },
        allFloors: { type: 'boolean', description: 'For SVG/PDF: render all floors (side-by-side in SVG, one page per floor in PDF).' },
        dimensionUnits: { type: 'string', enum: ['m', 'mm'], description: 'Dimension chain units (default m).' },
        width: { type: 'number', description: 'SVG width in pixels (default 1400).' },
      },
      additionalProperties: false,
    },
  },
];

const MCP_RESOURCES = [
  {
    uri: 'kerros://dsl/reference',
    name: 'Kerros Floorplan DSL Reference',
    description: 'Syntax, units, coordinate system (Y-up metres), and examples for the Kerros DSL.',
    mimeType: 'text/markdown',
  },
  {
    uri: 'kerros://dsl/templates',
    name: 'Kerros Starter DSL Templates',
    description: 'Ready-to-compile starter floorplans (apartment, two-storey office, open loft).',
    mimeType: 'application/json',
  },
];

export class KerrosMcpServer {
  private bridgeUrl?: string;
  private filePath?: string;
  private headlessProject: ProjectDocument | null = null;
  private headlessSource = '';

  constructor(options: KerrosMcpOptions = {}) {
    this.bridgeUrl = options.bridgeUrl?.replace(/\/$/, '');
    this.filePath = options.filePath;
  }

  private async ensureHeadlessProject(): Promise<ProjectDocument> {
    if (this.headlessProject) return this.headlessProject;
    if (this.filePath && existsSync(this.filePath)) {
      const text = await readFile(this.filePath, 'utf8');
      const { project } = parseExport(text);
      this.headlessProject = project;
      if (project.dsl?.source) this.headlessSource = project.dsl.source;
      return project;
    }
    this.headlessProject = emptyProject(geoOrigin([24.938, 60.169]), 'Untitled plan');
    return this.headlessProject;
  }

  private async saveHeadless(project: ProjectDocument) {
    this.headlessProject = project;
    if (!this.filePath) return;
    const saved = { ...project, updatedAt: new Date().toISOString(), embeddedAssets: {} };
    await writeFile(this.filePath, JSON.stringify(saved, null, 2), 'utf8');
  }

  private async checkBridge(): Promise<{ connected: boolean; status?: Record<string, unknown> }> {
    if (!this.bridgeUrl) return { connected: false };
    try {
      const res = await fetch(`${this.bridgeUrl}/api/bridge/status`, { signal: AbortSignal.timeout(1500) });
      if (!res.ok) return { connected: false };
      const data = (await res.json()) as { connected?: boolean } & Record<string, unknown>;
      return { connected: Boolean(data.connected), status: data };
    } catch {
      return { connected: false };
    }
  }

  private async callBridge(method: string, params: Record<string, unknown> = {}) {
    const res = await fetch(`${this.bridgeUrl}/api/bridge/rpc`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method, params }),
      signal: AbortSignal.timeout(20_000),
    });
    return (await res.json()) as { ok: boolean; result?: unknown; error?: string };
  }

  async handleMessage(req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
    // Notifications have no id and require no reply
    if (req.id === undefined) return null;
    const id = req.id;

    try {
      switch (req.method) {
        case 'initialize':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: '2024-11-05',
              capabilities: { tools: {}, resources: {} },
              serverInfo: { name: 'kerros-mcp', version: '0.1.0' },
              instructions:
                'Call describe_dsl (e.g. topic: "all" or "enums") or read kerros://dsl/reference to learn Kerros Floorplan DSL primitives and enums (Y-up metres). Call execute_dsl to compile and live-rebuild floorplans, get_scene_info for semantic areas/reachability/linting, and render_view to inspect the plan.',
            },
          };

        case 'ping':
          return { jsonrpc: '2.0', id, result: {} };

        case 'tools/list':
          return { jsonrpc: '2.0', id, result: { tools: MCP_TOOLS } };

        case 'resources/list':
          return { jsonrpc: '2.0', id, result: { resources: MCP_RESOURCES } };

        case 'resources/read': {
          const uri = String(req.params?.uri ?? '');
          if (uri === 'kerros://dsl/reference') {
            return {
              jsonrpc: '2.0',
              id,
              result: { contents: [{ uri, mimeType: 'text/markdown', text: DSL_REFERENCE }] },
            };
          }
          if (uri === 'kerros://dsl/templates') {
            return {
              jsonrpc: '2.0',
              id,
              result: { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(DSL_TEMPLATES, null, 2) }] },
            };
          }
          return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${uri}` } };
        }

        case 'tools/call': {
          const name = String(req.params?.name ?? '');
          const args = (req.params?.arguments ?? {}) as Record<string, unknown>;
          const toolResult = await this.callTool(name, args);
          return { jsonrpc: '2.0', id, result: toolResult };
        }

        default:
          return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${req.method}` } };
      }
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: err instanceof Error ? err.message : String(err) },
      };
    }
  }

  private async callTool(
    name: string,
    args: Record<string, unknown>,
  ): Promise<{ content: Array<{ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }>; isError?: boolean }> {
    const bridge = await this.checkBridge();

    if (name === 'describe_dsl') {
      const raw = typeof args.topic === 'string' ? args.topic : 'overview';
      const topic = (DSL_SPEC_TOPICS as readonly string[]).includes(raw) ? (raw as DslSpecTopic) : 'overview';
      return {
        content: [{ type: 'text', text: JSON.stringify(describeDsl(topic), null, 2) }],
      };
    }

    if (name === 'get_bridge_status') {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                mode: bridge.connected ? 'live-bridge' : 'headless',
                bridgeUrl: this.bridgeUrl ?? null,
                filePath: this.filePath ?? null,
                ...(bridge.status ?? { connected: false }),
              },
              null,
              2,
            ),
          },
        ],
      };
    }

    // Live browser bridge mode
    if (bridge.connected) {
      const reply = await this.callBridge(name, args);
      if (!reply.ok) {
        return {
          isError: true,
          content: [{ type: 'text', text: reply.error || JSON.stringify(reply.result ?? 'Bridge call failed.') }],
        };
      }
      if (name === 'render_view') {
        const res = reply.result as { format?: string; base64?: string; bytes?: number; paperSize?: string; svg?: string; dxf?: string };
        const savePath = typeof args.savePath === 'string' && args.savePath.trim() ? args.savePath.trim() : undefined;
        if (res.format === 'png' && res.base64) {
          return {
            content: [
              { type: 'text', text: 'Captured live Kerros viewport PNG (mode: live-bridge).' },
              { type: 'image', data: res.base64, mimeType: 'image/png' },
            ],
          };
        }
        if (res.format === 'pdf' && res.base64) {
          if (savePath) {
            await writeFile(savePath, Buffer.from(res.base64, 'base64'));
            return {
              content: [{ type: 'text', text: `Saved architectural PDF (${res.paperSize ?? 'A3'}, ${res.bytes ?? 0} bytes) to ${savePath}` }],
            };
          }
          return {
            content: [{ type: 'text', text: JSON.stringify({ mode: 'live-bridge', format: 'pdf', paperSize: res.paperSize, bytes: res.bytes, base64: res.base64 }) }],
          };
        }
        if (res.format === 'dxf') {
          if (savePath) {
            await writeFile(savePath, res.dxf ?? '', 'utf8');
            return { content: [{ type: 'text', text: `Saved architectural DXF to ${savePath}` }] };
          }
          return { content: [{ type: 'text', text: res.dxf ?? '' }] };
        }
        if (savePath) {
          await writeFile(savePath, res.svg ?? '', 'utf8');
          return { content: [{ type: 'text', text: `Saved architectural SVG to ${savePath}` }] };
        }
        return { content: [{ type: 'text', text: res.svg ?? '' }] };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify({ mode: 'live-bridge', ...(reply.result as object) }, null, 2) }],
      };
    }

    // Headless mode fallback
    const current = await this.ensureHeadlessProject();

    switch (name) {
      case 'get_dsl': {
        const source = this.headlessSource || current.dsl?.source || projectToDsl(current);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ mode: 'headless', projectId: current.id, projectName: current.name, source }, null, 2),
            },
          ],
        };
      }

      case 'execute_dsl': {
        const source = typeof args.source === 'string' ? args.source : '';
        if (!source.trim()) {
          return { isError: true, content: [{ type: 'text', text: 'Missing non-empty DSL source.' }] };
        }
        const compiled = compileDsl(source, {
          projectId: current.id,
          defaultOrigin: current.origin,
          defaultDatum: current.datum,
        });
        if (!compiled.ok) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: JSON.stringify({ mode: 'headless', ok: false, diagnostics: compiled.diagnostics }, null, 2),
              },
            ],
          };
        }
        this.headlessSource = source;
        await this.saveHeadless(compiled.project);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  mode: 'headless',
                  ok: true,
                  diagnostics: compiled.diagnostics,
                  symbols: compiled.symbols,
                  description: describeProject(compiled.project),
                  lint: lintProject(compiled.project),
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case 'apply_mutations': {
        const mutations = Array.isArray(args.mutations) ? (args.mutations as Mutation[]) : [];
        if (!mutations.length) {
          return { isError: true, content: [{ type: 'text', text: 'Provide a non-empty mutations array.' }] };
        }
        const res = applyMutations(current, mutations);
        if (!res.ok) {
          return { isError: true, content: [{ type: 'text', text: res.error }] };
        }
        this.headlessSource = '';
        await this.saveHeadless(res.project);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  mode: 'headless',
                  ok: true,
                  outcomes: res.outcomes,
                  description: describeProject(res.project),
                  lint: lintProject(res.project),
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case 'get_scene_info': {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  mode: 'headless',
                  description: describeProject(current),
                  lint: lintProject(current),
                },
                null,
                2,
              ),
            },
          ],
        };
      }

      case 'render_view': {
        const floorId = typeof args.floorId === 'string' || args.floorId === null ? (args.floorId as string | null) : undefined;
        const dimensionUnits = args.dimensionUnits === 'mm' ? 'mm' : 'm';
        const savePath = typeof args.savePath === 'string' && args.savePath.trim() ? args.savePath.trim() : undefined;
        if (args.format === 'pdf') {
          const paperSize = args.paperSize === 'A4' || args.paperSize === 'A2' ? args.paperSize : 'A3';
          const allFloors = args.allFloors === true || (args.allFloors === undefined && floorId === undefined);
          const bytes = exportArchitecturalPdf(current, { floorId, allFloors, paperSize, dimensionUnits });
          if (savePath) {
            await writeFile(savePath, bytes);
            return {
              content: [{ type: 'text', text: `Saved architectural PDF (${paperSize}, ${bytes.length} bytes) to ${savePath}` }],
            };
          }
          return {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  mode: 'headless',
                  format: 'pdf',
                  paperSize,
                  bytes: bytes.length,
                  base64: Buffer.from(bytes).toString('base64'),
                }),
              },
            ],
          };
        }
        if (args.format === 'dxf') {
          const dxf = exportArchitecturalDxf(current, { floorId, dimensionUnits });
          if (savePath) {
            await writeFile(savePath, dxf, 'utf8');
            return { content: [{ type: 'text', text: `Saved architectural DXF to ${savePath}` }] };
          }
          return { content: [{ type: 'text', text: dxf }] };
        }
        const width = typeof args.width === 'number' ? args.width : 1400;
        const allFloors = args.allFloors === true || (args.allFloors === undefined && current.floors.length > 1 && floorId === undefined);
        const svg = exportArchitecturalSvg(current, { floorId, allFloors, width, dimensionUnits });
        if (savePath) {
          await writeFile(savePath, svg, 'utf8');
          return { content: [{ type: 'text', text: `Saved architectural SVG to ${savePath}` }] };
        }
        return { content: [{ type: 'text', text: svg }] };
      }

      default:
        return { isError: true, content: [{ type: 'text', text: `Unknown tool: ${name}` }] };
    }
  }
}
