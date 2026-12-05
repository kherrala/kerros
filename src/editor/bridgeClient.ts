import {
  compileDsl,
  describeProject,
  exportArchitecturalDxf,
  exportArchitecturalPdf,
  exportArchitecturalSvg,
  lintProject,
  projectToDsl,
} from '../dsl';
import { applyMutations, type Mutation } from '../model/mutations';
import type { ProjectDocument } from '../model/types';

export interface BridgeHandlers {
  getProject: () => ProjectDocument;
  getSource: () => string;
  isDiverged: () => boolean;
  getViewState: () => { floorId: string | null; viewMode: '2d' | '3d' | 'walk'; selectedId: string | null };
  setViewState: (opts: {
    floorId?: string | null;
    mode?: '2d' | '3d' | 'walk';
    basemap?: 'plan' | 'host';
    stack?: boolean;
  }) => void;
  applyProject: (next: ProjectDocument, source?: string) => Promise<void> | void;
  captureCanvasPng?: () => Promise<string | null>;
}

export interface BridgeConnection {
  close: () => void;
}

interface BridgeRpcPayload {
  id: string;
  method: string;
  params?: Record<string, unknown>;
}

/**
 * Connect an open Kerros browser editor tab to the local MCP bridge relay over SSE + POST.
 * Dynamically imported only when the user enables "MCP bridge" in Code Mode.
 */
export function connectLiveBridge(
  handlers: BridgeHandlers,
  onStatus: (status: 'connecting' | 'connected' | 'error', error?: string) => void,
  baseUrl = '/api/bridge',
): BridgeConnection {
  onStatus('connecting');
  const es = new EventSource(`${baseUrl}/events`);

  const reply = async (id: string, ok: boolean, payload: { result?: unknown; error?: string }) => {
    const project = handlers.getProject();
    await fetch(`${baseUrl}/reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        ok,
        ...payload,
        clientInfo: {
          projectId: project.id,
          projectName: project.name,
          updatedAt: project.updatedAt,
        },
      }),
    });
  };

  es.addEventListener('connected', () => {
    onStatus('connected');
  });

  es.onerror = () => {
    onStatus('error', 'Bridge server offline (start with `npm run api`).');
  };

  es.addEventListener('rpc', async event => {
    let req: BridgeRpcPayload;
    try {
      req = JSON.parse((event as MessageEvent<string>).data) as BridgeRpcPayload;
    } catch {
      return;
    }
    try {
      const params = req.params ?? {};
      const current = handlers.getProject();

      switch (req.method) {
        case 'get_dsl': {
          const existing = handlers.getSource();
          const source = !existing || handlers.isDiverged() ? projectToDsl(current) : existing;
          await reply(req.id, true, {
            result: {
              source,
              diverged: handlers.isDiverged(),
              projectId: current.id,
              projectName: current.name,
            },
          });
          return;
        }

        case 'execute_dsl': {
          const source = typeof params.source === 'string' ? params.source : '';
          if (!source.trim()) {
            await reply(req.id, false, { error: 'Missing non-empty DSL source.' });
            return;
          }
          const compiled = compileDsl(source, {
            projectId: current.id,
            defaultOrigin: current.origin,
            defaultDatum: current.datum,
          });
          if (!compiled.ok) {
            await reply(req.id, false, {
              error: compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n'),
              result: { ok: false, diagnostics: compiled.diagnostics },
            });
            return;
          }
          await handlers.applyProject(compiled.project, source);
          const wantedBasemap =
            params.basemap === 'plan' || params.basemap === 'host'
              ? params.basemap
              : params.basemap === 'map'
                ? 'host'
                : compiled.basemap;
          if (wantedBasemap) handlers.setViewState({ basemap: wantedBasemap });
          if (typeof params.stack === 'boolean') handlers.setViewState({ stack: params.stack });
          if (typeof params.floorId === 'string' || params.floorId === null) {
            handlers.setViewState({ floorId: params.floorId as string | null });
          }
          await reply(req.id, true, {
            result: {
              ok: true,
              diagnostics: compiled.diagnostics,
              symbols: compiled.symbols,
              description: describeProject(compiled.project),
              lint: lintProject(compiled.project),
            },
          });
          return;
        }

        case 'apply_mutations': {
          const mutations = Array.isArray(params.mutations) ? (params.mutations as Mutation[]) : [];
          if (!mutations.length) {
            await reply(req.id, false, { error: 'Provide a non-empty mutations array.' });
            return;
          }
          const res = applyMutations(current, mutations);
          if (!res.ok) {
            await reply(req.id, false, { error: res.error });
            return;
          }
          await handlers.applyProject(res.project);
          await reply(req.id, true, {
            result: {
              ok: true,
              outcomes: res.outcomes,
              description: describeProject(res.project),
              lint: lintProject(res.project),
            },
          });
          return;
        }

        case 'get_scene_info': {
          const view = handlers.getViewState();
          await reply(req.id, true, {
            result: {
              description: describeProject(current),
              lint: lintProject(current),
              view,
            },
          });
          return;
        }

        case 'render_view': {
          const format =
            params.format === 'png' ? 'png' : params.format === 'dxf' ? 'dxf' : params.format === 'pdf' ? 'pdf' : 'svg';
          if (params.mode === '2d' || params.mode === '3d' || params.mode === 'walk') {
            handlers.setViewState({ mode: params.mode });
          }
          if (params.basemap === 'plan' || params.basemap === 'host' || params.basemap === 'map') {
            handlers.setViewState({ basemap: params.basemap === 'plan' ? 'plan' : 'host' });
          }
          if (typeof params.stack === 'boolean') {
            handlers.setViewState({ stack: params.stack });
          }
          if (typeof params.floorId === 'string' || params.floorId === null) {
            handlers.setViewState({ floorId: params.floorId as string | null });
          }
          if (format === 'png' && handlers.captureCanvasPng) {
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
            const dataUrl = await handlers.captureCanvasPng();
            if (dataUrl) {
              await reply(req.id, true, {
                result: { format: 'png', base64: dataUrl.replace(/^data:image\/png;base64,/, '') },
              });
              return;
            }
          }
          const floorId =
            typeof params.floorId === 'string' || params.floorId === null
              ? (params.floorId as string | null)
              : handlers.getViewState().floorId;
          const dimensionUnits = params.dimensionUnits === 'mm' ? 'mm' : 'm';
          if (format === 'dxf') {
            await reply(req.id, true, {
              result: { format: 'dxf', dxf: exportArchitecturalDxf(current, { floorId, dimensionUnits }) },
            });
            return;
          }
          if (format === 'pdf') {
            const paperSize = params.paperSize === 'A4' || params.paperSize === 'A2' ? params.paperSize : 'A3';
            const allFloors =
              params.allFloors === true || (params.allFloors === undefined && params.floorId === undefined);
            const bytes = exportArchitecturalPdf(current, { floorId, allFloors, paperSize, dimensionUnits });
            let bin = '';
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            await reply(req.id, true, {
              result: { format: 'pdf', base64: btoa(bin), bytes: bytes.length, paperSize },
            });
            return;
          }
          const width = typeof params.width === 'number' ? params.width : 1400;
          const allFloors =
            params.allFloors === true ||
            (params.allFloors === undefined && current.floors.length > 1 && params.floorId === undefined);
          await reply(req.id, true, {
            result: {
              format: 'svg',
              svg: exportArchitecturalSvg(current, { floorId, allFloors, width, dimensionUnits }),
            },
          });
          return;
        }

        default:
          await reply(req.id, false, { error: `Unknown bridge RPC method '${req.method}'.` });
      }
    } catch (err) {
      await reply(req.id, false, { error: err instanceof Error ? err.message : String(err) });
    }
  });

  return {
    close: () => {
      es.close();
    },
  };
}
