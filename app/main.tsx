import { lazy, Suspense, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight,
  Building2,
  Castle,
  CircleAlert,
  Code2,
  Copy,
  Eye,
  Landmark,
  Layers3,
  Moon,
  Plus,
  Radio,
  Sun,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react';
import { copyProject, type ProjectDocument, type ProjectSummary } from '@kerros/schema';
import {
  KerrosThemeProvider,
  useDarkMode,
  importProject,
  IndexedAssetRepository,
  LocalProjectRepository,
  IndexedProjectRepository,
  type PlannerAdapters,
  type SitePlannerProps,
} from '@kerros/editor/host';
import type { BackroomsOptions } from './demo/backrooms';
import {
  BACKROOMS_ID,
  CASTLE_ID,
  CENTRAL_HELSINKI_ID,
  currentDemoId,
  DEMO_IDS,
  SILO_ID,
  STOCKMANN_DSL_ID,
  STOCKMANN_ID,
  TAMPERE_STATION_ID,
} from './demo/ids';
import { migrateStockmann } from './demo/migrate';
import { BackroomsCard } from './BackroomsCard';
import { useLiftController } from './LiftPanel';
// The generators are dynamic: between them they build several thousand objects' worth of code, and
// the page they would sit in mostly shows a picker. `newProject` is the one thing the picker itself
// needs, so it keeps its own tiny module.
import { cachedBrowserOrigin, detectBrowserOrigin, FALLBACK_ORIGIN, newProject } from './demo/blank';
import { mmlBasemap } from './mmlBasemap';
import { createAiImportAdapter, createPdfDrawingAdapter } from './aiImport';
import type { ImportProjection } from '@kerros/editor/host';
import { clearViewLink, parseViewLink, writeViewLink, type ViewLink } from './viewLink';
import { setupMaplibreWorker } from './maplibreWorker';
import { en } from './strings';
import 'maplibre-gl/dist/maplibre-gl.css';
import '../src/styles.css';
import './reset.css';

// Nothing on the home screen draws a plan, and the two surfaces that do drag maplibre and three in
// behind them — 1.7 MB the picker has no use for. The `/host` subpath above is the same facade minus
// the renderer, so naming these two through a dynamic import is what keeps the two halves apart: the
// renderer is fetched while the chosen project is being read out of storage.
const loadEditor = () => Promise.all([setupMaplibreWorker(), import('@kerros/editor')]).then(([, editor]) => editor);
const SitePlanner = lazy(() => loadEditor().then(m => ({ default: m.FloorEditor })));
const SiteViewer = lazy(() => loadEditor().then(m => ({ default: m.SiteViewer })));

const DEMOS = [
  {
    icon: Building2,
    title: 'Stockmann Helsinki',
    text: 'The real Stockmann department store, traced from its MML footprint: eight retail floors around a glass-roofed atrium, an escalator spine and enclosed lift and stair cores.',
  },
] as const;

/** Load only the requested sample, and only when storage did not supply it. Deep links used to
 * regenerate the department store, hundred-floor silo and Backrooms even for a saved user plan. */
async function builtIn(id: string | null) {
  if (id === STOCKMANN_ID) return (await import('./demo/demo')).createDemo();
  if (id === STOCKMANN_DSL_ID) return (await import('./demo/stockmannPureDsl')).createStockmannDsl();
  if (id === TAMPERE_STATION_ID) return (await import('./demo/tampereStationDsl')).createTampereStationDsl();
  if (id === CENTRAL_HELSINKI_ID) return (await import('./demo/centralHelsinkiDsl')).createCentralHelsinkiDsl();
  if (id === SILO_ID) return (await import('./demo/silo')).createSilo();
  if (id === BACKROOMS_ID) return (await import('./demo/backrooms')).createBackrooms();
  if (id === CASTLE_ID) return (await import('./demo/castle')).createCastle();
  return null;
}

function PlanningSession({ readOnly, ...props }: SitePlannerProps & { readOnly: boolean }) {
  const [project, setProject] = useState(props.project);
  const activeProjectId = useRef(project.id);
  const controller = useLiftController(project);
  const elevators = useMemo(
    () => ({ statuses: controller.statuses, call: controller.call, hold: controller.hold }),
    [controller.statuses, controller.call, controller.hold],
  );
  const Surface = readOnly ? SiteViewer : SitePlanner;
  return (
    <Surface
      {...props}
      elevators={elevators}
      onViewChange={view => writeViewLink({ ...view, project: activeProjectId.current })}
      onChange={p => {
        // JSON import changes the editor's document identity within this session. Every later
        // view link and reload must follow that imported document, not the original blank site.
        if (activeProjectId.current !== p.id) {
          activeProjectId.current = p.id;
          writeViewLink({ ...parseViewLink(), project: p.id });
        }
        setProject(p);
        props.onChange?.(p);
      }}
    />
  );
}

function Home() {
  const [dark, toggleDark] = useDarkMode();
  // Start fetching the renderer while the picker is on screen. Keeping it out of the eager bundle is
  // what stopped it delaying first paint; it is also the only thing anyone does next, so waiting for
  // the click to begin a 1.7 MB download would trade a slow start for a stare. Idle-scheduled, so it
  // queues behind the picker's own work rather than competing with it.
  useEffect(() => {
    const warm = () => void loadEditor();
    const idle = (window as unknown as { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const handle = idle ? idle(warm) : window.setTimeout(warm, 400);
    return () => {
      const cancel = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (idle && cancel) cancel(handle);
      else window.clearTimeout(handle);
    };
  }, []);
  // No `status` adapter here: this reference app models premises, it does not monitor them. A host
  // with live data supplies its own StatusFeed implementation (see the viewer/editor reference docs).
  // The MML basemap (and its API key) are the host's concern: the env read lives here, not in the library editor.
  // proj4 and its projection table are 130 kB, and the only thing that asks for them is the CRS
  // picker in the footprint-import dialog — which lives inside the editor, behind opening a project.
  // Fetched when one is opened rather than before the picker has drawn, which is the same reason the
  // renderer is lazy: the home screen has no use for either.
  const [projections, setProjections] = useState<ImportProjection[]>();
  const repositories = useMemo(
    () => ({
      projects: new IndexedProjectRepository(new LocalProjectRepository()),
      assets: new IndexedAssetRepository(),
      basemap: import.meta.env.VITE_MML_API_KEY ? mmlBasemap(import.meta.env.VITE_MML_API_KEY) : undefined,
      aiImport: import.meta.env.VITE_AI_IMPORT_URL
        ? createAiImportAdapter(import.meta.env.VITE_AI_IMPORT_URL)
        : undefined,
      pdfDrawing: import.meta.env.VITE_AI_IMPORT_URL
        ? createPdfDrawingAdapter(import.meta.env.VITE_AI_IMPORT_URL)
        : undefined,
    }),
    [],
  );
  const adapters = useMemo<PlannerAdapters>(
    () => ({ ...repositories, importProjections: projections }),
    [repositories, projections],
  );
  const [open, setOpen] = useState<{
    project: ProjectDocument;
    readOnly: boolean;
    view?: ViewLink & { mode?: 'view' | 'edit' | 'live' };
    initialCode?: SitePlannerProps['initialCode'];
  } | null>(null);
  const [mcpListening, setMcpListening] = useState(false);
  const gpsOriginRef = useRef<[number, number] | null>(cachedBrowserOrigin());
  // Quietly refresh cached GPS if geolocation permission is already granted (never prompts unprompted).
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions) return;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then(perm => {
        if (perm.state === 'granted') {
          void detectBrowserOrigin(3000).then(pt => {
            if (pt) gpsOriginRef.current = pt;
          });
        }
      })
      .catch(() => {});
  }, []);
  const openBlank = async (opts?: { initialCode?: SitePlannerProps['initialCode']; threeD?: boolean }) => {
    const pt = gpsOriginRef.current ?? (await detectBrowserOrigin(2500));
    if (pt) gpsOriginRef.current = pt;
    // Keep cached GPS fresh in background for subsequent opens.
    else
      void detectBrowserOrigin(4000).then(next => {
        if (next) gpsOriginRef.current = next;
      });
    setOpen({
      project: newProject('Untitled site', pt),
      readOnly: false,
      view: { mode: 'edit', ...(opts?.threeD ? { threeD: true } : {}) },
      initialCode: opts?.initialCode,
    });
  };
  const openNewCodeProject = async () => {
    try {
      const pt = gpsOriginRef.current ?? (await detectBrowserOrigin(2500));
      if (pt) gpsOriginRef.current = pt;
      const anchor = pt ?? FALLBACK_ORIGIN;
      const { compileDsl } = await import('../src/dsl');
      const starter = [
        'project "Untitled Code Plan" {',
        `  origin (${anchor[0].toFixed(5)}, ${anchor[1].toFixed(5)})`,
        '  facing south',
        '  basemap map',
        '  city-buildings on',
        '}',
        '',
        'floor ground "Ground Floor" elevation 0m height 3.2m {',
        '  room living "Living Room" at (0, 0) size 6m x 5m material oak',
        '  room kitchen "Kitchen" right-of living size 4m x 5m material tile',
        '  door entry "Main Door" on living.south at 50% width 1.0m swing in',
        '  opening between living and kitchen width 2.8m',
        '  window on living.south at 20% width 1.8m',
        '  window on kitchen.south at 50% width 1.6m',
        '}',
        '',
        'expect all-reachable',
        'expect lint-clean',
        '',
      ].join('\n');
      const compiled = compileDsl(starter, { defaultOrigin: anchor });
      if (!compiled.ok) throw new Error(compiled.diagnostics[0]?.message ?? 'Could not compile starter plan.');
      await adapters.projects.save(compiled.project);
      setOpen({
        project: compiled.project,
        readOnly: false,
        view: { mode: 'edit', threeD: true, basemap: 'host' },
        initialCode: { open: true, source: starter },
      });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const openOsmMapImport = async () => {
    const pt = gpsOriginRef.current ?? (await detectBrowserOrigin(2500));
    if (pt) gpsOriginRef.current = pt;
    const anchor = pt ?? FALLBACK_ORIGIN;
    setOpen({
      project: newProject('Imported OSM Building', anchor),
      readOnly: false,
      view: { mode: 'edit', threeD: true, basemap: 'host' },
      initialCode: { open: true, pickFromMap: true },
    });
  };
  // While on the dashboard, listen to the local MCP bridge (if running) so an incoming `execute_dsl`
  // from an AI agent immediately creates & opens the live 3D editor without manual clicks.
  useEffect(() => {
    if (open) {
      setMcpListening(false);
      return;
    }
    let cancelled = false;
    let es: EventSource | null = null;
    void fetch('/api/bridge/status')
      .then(r => (r.ok ? r.json() : null))
      .then(status => {
        if (cancelled || !status) return;
        es = new EventSource('/api/bridge/events');
        es.addEventListener('connected', () => {
          if (!cancelled) setMcpListening(true);
        });
        es.onerror = () => {
          if (!cancelled) setMcpListening(false);
        };
        es.addEventListener('rpc', async event => {
          let req: { id: string; method: string; params?: Record<string, unknown> };
          try {
            req = JSON.parse((event as MessageEvent<string>).data);
          } catch {
            return;
          }
          const reply = (ok: boolean, payload: { result?: unknown; error?: string }) =>
            fetch('/api/bridge/reply', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: req.id, ok, ...payload }),
            });
          try {
            if (req.method === 'execute_dsl') {
              const source = typeof req.params?.source === 'string' ? req.params.source : '';
              if (!source.trim()) {
                await reply(false, { error: 'Missing non-empty DSL source.' });
                return;
              }
              const { compileDsl, describeProject, lintProject } = await import('../src/dsl');
              const gps = gpsOriginRef.current ?? (await detectBrowserOrigin(1500));
              if (gps) gpsOriginRef.current = gps;
              const compiled = compileDsl(source, gps ? { defaultOrigin: gps } : undefined);
              if (!compiled.ok) {
                await reply(false, {
                  error: compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n'),
                });
                return;
              }
              await adapters.projects.save(compiled.project);
              await reply(true, {
                result: {
                  ok: true,
                  diagnostics: compiled.diagnostics,
                  symbols: compiled.symbols,
                  description: describeProject(compiled.project),
                  lint: lintProject(compiled.project),
                },
              });
              es?.close();
              if (!cancelled) {
                const basemapPref =
                  req.params?.basemap === 'plan' || compiled.basemap === 'plan' ? ('plan' as const) : undefined;
                setOpen({
                  project: compiled.project,
                  readOnly: false,
                  view: { mode: 'edit', threeD: true, ...(basemapPref ? { basemap: basemapPref } : {}) },
                  initialCode: { open: true, source, bridge: true },
                });
              }
              return;
            }
            if (req.method === 'get_scene_info') {
              await reply(true, {
                result: {
                  view: { screen: 'dashboard' },
                  note: 'Dashboard is open and ready. Call execute_dsl to create and open a live building in the 3D editor.',
                },
              });
              return;
            }
            await reply(false, {
              error: `Browser is currently on the dashboard. Call execute_dsl to create and open a project live, or open a project first.`,
            });
          } catch (e) {
            await reply(false, { error: e instanceof Error ? e.message : String(e) });
          }
        });
      })
      .catch(() => {
        if (!cancelled) setMcpListening(false);
      });
    return () => {
      cancelled = true;
      es?.close();
    };
  }, [open, adapters.projects]);
  useEffect(() => {
    if (!open || projections) return;
    void import('./importProjections').then(m => setProjections(m.importProjections));
  }, [open, projections]);
  const [saved, setSaved] = useState<ProjectSummary[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const refresh = () => {
    adapters.projects
      .list()
      .then(setSaved)
      .catch(() => setSaved([]));
  };
  // Stockmann keeps its saved layout under one stable ID. Migrate before pruning other obsolete demos.
  useEffect(() => {
    (async () => {
      await migrateStockmann(adapters.projects);
      const current = new Set(DEMO_IDS);
      for (const summary of await adapters.projects.list().catch(() => []))
        if (summary.id.startsWith('demo-') && !current.has(summary.id))
          await adapters.projects.delete(summary.id).catch(() => {});
      refresh();
    })().catch(e => setError((e as Error).message));
  }, [adapters.projects]);
  // Deep links (#p=<id>&f=…&v=…&c=…) reopen a project straight into the exact linked view. Saved
  // copies win; the built-in demo generators answer for their fixed ids on a fresh browser.
  useEffect(() => {
    const link = parseViewLink();
    if (!link.project) return;
    (async () => {
      await migrateStockmann(adapters.projects);
      const wanted = link.project!;
      const current = currentDemoId(wanted);
      const saved = await adapters.projects.load(current ?? wanted).catch(() => null);
      const staleDemo = current !== null && current !== wanted;
      const staleStockmann =
        !!saved &&
        ((saved.id === STOCKMANN_ID &&
          saved.name === 'Stockmann Helsinki' &&
          !saved.dsl?.source.includes('stockmann-v15')) ||
          (saved.id === STOCKMANN_DSL_ID &&
            saved.name === 'Stockmann Helsinki · Pure DSL' &&
            !saved.dsl?.source.includes('stockmann-pure-dsl-v5')) ||
          (saved.id === TAMPERE_STATION_ID &&
            saved.name === 'Tampere Railway Station' &&
            !saved.dsl?.source.includes('tampere-station-dsl-v2')));
      const demo =
        (staleDemo && current !== STOCKMANN_ID && current !== STOCKMANN_DSL_ID && current !== TAMPERE_STATION_ID
          ? undefined
          : staleStockmann
            ? undefined
            : saved) ?? (await builtIn(current));
      if (staleStockmann && demo) await adapters.projects.save(demo).catch(() => {});
      if (demo) {
        const view = { ...link, project: demo.id };
        if (demo.id !== wanted) writeViewLink(view);
        setOpen({ project: demo, readOnly: false, view });
      } else setError('The linked project is not available in this browser.');
    })().catch(e => setError((e as Error).message));
  }, [adapters.projects]);
  // Reopening a demo resumes its saved copy so edits survive the trip back home.
  // An untouched pre-redesign Stockmann copy (default name, missing v2 DSL) refreshes once automatically.
  async function openDemo(readOnly = false) {
    try {
      await migrateStockmann(adapters.projects);
      const existing = await adapters.projects.load(STOCKMANN_ID);
      const staleStockmann =
        !!existing && existing.name === 'Stockmann Helsinki' && !existing.dsl?.source.includes('stockmann-v15');
      const project = existing && !staleStockmann ? existing : (await import('./demo/demo')).createDemo();
      if (staleStockmann) await adapters.projects.save(project).catch(() => {});
      setOpen({ project, readOnly });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function openSilo() {
    const existing = await adapters.projects.load(SILO_ID).catch(() => null);
    const project = existing ?? (await import('./demo/silo')).createSilo();
    setOpen({ project, readOnly: false });
  }
  async function openStockmannDsl() {
    try {
      const existing = await adapters.projects.load(STOCKMANN_DSL_ID).catch(() => null);
      const stale =
        !!existing &&
        existing.name === 'Stockmann Helsinki · Pure DSL' &&
        !existing.dsl?.source.includes('stockmann-pure-dsl-v5');
      const project = existing && !stale ? existing : (await import('./demo/stockmannPureDsl')).createStockmannDsl();
      if (stale) await adapters.projects.save(project).catch(() => {});
      setOpen({
        project,
        readOnly: false,
        view: { floor: project.initialFloorId, mode: 'edit', threeD: true },
        initialCode: { open: true, source: project.dsl?.source },
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function openCentralHelsinki() {
    try {
      const existing = await adapters.projects.load(CENTRAL_HELSINKI_ID).catch(() => null);
      const stale =
        !!existing &&
        existing.name.startsWith('Central Helsinki') &&
        !existing.dsl?.source.includes('central-helsinki-multi-building-dsl-v7');
      const project =
        existing && !stale ? existing : (await import('./demo/centralHelsinkiDsl')).createCentralHelsinkiDsl();
      if (stale) await adapters.projects.save(project).catch(() => {});
      setOpen({
        project,
        readOnly: false,
        view: { floor: project.initialFloorId, mode: 'edit', threeD: true },
        initialCode: { open: true, source: project.dsl?.source },
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function openTampereStation() {
    try {
      const existing = await adapters.projects.load(TAMPERE_STATION_ID).catch(() => null);
      const stale =
        !!existing &&
        existing.name === 'Tampere Railway Station' &&
        !existing.dsl?.source.includes('tampere-station-dsl-v2');
      const project =
        existing && !stale ? existing : (await import('./demo/tampereStationDsl')).createTampereStationDsl();
      if (stale) await adapters.projects.save(project).catch(() => {});
      setOpen({
        project,
        readOnly: false,
        view: { floor: project.initialFloorId, mode: 'edit', threeD: true },
        initialCode: { open: true, source: project.dsl?.source },
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function openCastle() {
    try {
      const existing = await adapters.projects.load(CASTLE_ID).catch(() => null);
      const project = existing ?? (await import('./demo/castle')).createCastle();
      setOpen({
        project,
        readOnly: false,
        view: { floor: project.initialFloorId, mode: 'edit', threeD: true },
        initialCode: { open: true, source: project.dsl?.source },
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function openBackrooms(options: BackroomsOptions) {
    try {
      const demo = (await import('./demo/backrooms')).createBackrooms(options);
      const existing = await adapters.projects.load(demo.id).catch(() => null);
      setOpen({
        project: existing ?? demo,
        readOnly: false,
        // The Backrooms is the one sample whose whole point is being inside it — endless yellow rooms
        // read as a floor plan from above and as somewhere you are lost from eye level. It opens in
        // walk mode for the same reason a maze is not sold as a map of itself.
        // And on the plain ground: the rooms are nowhere, and the city they would otherwise be
        // drawn over is the most expensive thing in a frame nothing of it appears in.
        view: { floor: demo.initialFloorId, threeD: true, stack: false, walk: true, basemap: 'plan' },
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function openSaved(id: string, readOnly = false) {
    try {
      let project = await adapters.projects.load(id);
      if (!project) throw new Error('This project could not be loaded.');
      if (
        project.id === STOCKMANN_ID &&
        project.name === 'Stockmann Helsinki' &&
        !project.dsl?.source.includes('stockmann-v15')
      ) {
        project = (await import('./demo/demo')).createDemo();
        await adapters.projects.save(project).catch(() => {});
      } else if (
        project.id === STOCKMANN_DSL_ID &&
        project.name === 'Stockmann Helsinki · Pure DSL' &&
        !project.dsl?.source.includes('stockmann-pure-dsl-v5')
      ) {
        project = (await import('./demo/stockmannPureDsl')).createStockmannDsl();
        await adapters.projects.save(project).catch(() => {});
      } else if (
        project.id === TAMPERE_STATION_ID &&
        project.name === 'Tampere Railway Station' &&
        !project.dsl?.source.includes('tampere-station-dsl-v2')
      ) {
        project = (await import('./demo/tampereStationDsl')).createTampereStationDsl();
        await adapters.projects.save(project).catch(() => {});
      } else if (
        project.id === CENTRAL_HELSINKI_ID &&
        project.name.startsWith('Central Helsinki') &&
        !project.dsl?.source.includes('central-helsinki-multi-building-dsl-v7')
      ) {
        project = (await import('./demo/centralHelsinkiDsl')).createCentralHelsinkiDsl();
        await adapters.projects.save(project).catch(() => {});
      }
      setOpen({ project, readOnly });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function openFile(file: File) {
    try {
      const text = await file.text();
      if (/\.(dsl|kerros)$/i.test(file.name)) {
        const { compileDsl } = await import('../src/dsl');
        const gps = gpsOriginRef.current ?? (await detectBrowserOrigin(1500));
        const compiled = compileDsl(text, gps ? { defaultOrigin: gps } : undefined);
        if (!compiled.ok) {
          throw new Error(compiled.diagnostics.map(d => `L${d.line}:${d.column} ${d.message}`).join(' · '));
        }
        await adapters.projects.save(compiled.project);
        setOpen({
          project: compiled.project,
          readOnly: false,
          view: { mode: 'edit', threeD: true, ...(compiled.basemap === 'plan' ? { basemap: 'plan' } : {}) },
          initialCode: { open: true, source: text },
        });
        return;
      }
      // Straight into the editor: you imported it to work on it, not to look at it.
      const imported = await importProject(text, adapters.assets);
      const codeFirst = imported.dsl?.authoring === 'code';
      setOpen({
        project: imported,
        readOnly: false,
        view: { mode: 'edit', ...(codeFirst ? { threeD: true } : {}) },
        ...(codeFirst ? { initialCode: { open: true, source: imported.dsl?.source } } : {}),
      });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function duplicate(id: string) {
    try {
      const source = await adapters.projects.load(id);
      if (!source) throw new Error('This project could not be loaded.');
      const project = copyProject(source);
      await adapters.projects.save(project);
      setOpen({ project, readOnly: false });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  // Drop a project file anywhere on the home screen. Nothing here knows about CAD plans — those
  // land on a floor, so they belong to the editor's import dialog, which has its own dropzone.
  const [dragging, setDragging] = useState(false);
  const dropProps = {
    onDragOver: (e: DragEvent) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      setDragging(true);
    },
    onDragLeave: (e: DragEvent) => {
      // Only when the pointer leaves the shell, not on every child it crosses on the way.
      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
    },
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (!file) return;
      if (!/\.(json|dsl|kerros)$/i.test(file.name)) return setError('Drop a Kerros project JSON or DSL file.');
      void openFile(file);
    },
  };
  const back = () => {
    clearViewLink();
    setOpen(null);
    refresh();
  };
  // The host owns the URL: mirror the editor's view into a deep-link fragment as it changes.
  if (open) {
    const hostProps = {
      adapters,
      initialView: open.view,
      initialCode: open.initialCode,
      onBack: back,
    } as const;
    return (
      // The renderer arriving, not the map preparing a space — same spinner so the two waits read as
      // one, but its own class. `.map-loading` is MapCanvas saying it is not ready yet, and a test
      // that waits for the map has to be able to tell them apart.
      <Suspense
        fallback={
          <div className="renderer-loading">
            <span className="loading-orbit" />
          </div>
        }
      >
        <PlanningSession key={open.project.id} project={open.project} readOnly={open.readOnly} {...hostProps} />
      </Suspense>
    );
  }
  return (
    <div className={`home ${dragging ? 'dropping' : ''}`} {...dropProps}>
      <header className="home-header">
        <span className="brand">
          <span className="brand-mark">
            <Layers3 size={22} strokeWidth={2} />
          </span>
          <strong>{en.brand}</strong>
          <span className="brand-divider" />
          <span className="brand-product">{en.app}</span>
        </span>
        <span style={{ display: 'inline-flex', gap: 10, alignItems: 'center' }}>
          <button
            className={`code-bridge-btn ${mcpListening ? 'connected' : ''}`}
            title={
              mcpListening
                ? 'MCP bridge is listening — run execute_dsl from your AI agent to open a live building, or click to open Code Mode now'
                : 'Open a new project in Code Mode with the MCP bridge enabled'
            }
            onClick={() => void openBlank({ threeD: true, initialCode: { open: true, bridge: true } })}
          >
            <Radio size={13} />
            <span>{mcpListening ? 'MCP Live' : 'MCP Code'}</span>
          </button>
          <button
            className="icon-button"
            aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={toggleDark}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <span className="avatar">KH</span>
        </span>
      </header>
      <main className="home-main">
        <section className="home-hero">
          <span className="eyebrow">FLOOR &amp; SITE PLANNER</span>
          <h1>
            Model your premises.
            <br />
            In 2D and 3D.
          </h1>
          <p>
            Draw multi-floor buildings over real map geometry, author their spaces, openings and routes, and read the
            result back as a portable document — what you do with it is up to you.
          </p>
        </section>
        <div className="home-grid">
          <button className="home-card demo" onClick={() => void openCentralHelsinki()}>
            <span className="home-card-icon">
              <Landmark size={26} />
            </span>
            <strong>Central Helsinki · Multi-Building DSL</strong>
            <p>
              23 Central Helsinki landmarks surrounding the complete U-shaped Central Railway Station (South Headhouse,
              West &amp; East Wings / Grand Central, Clock Tower &amp; 3-bay Glass Train Shed), Postitalo, Sanomatalo,
              Oodi Central Library, Sokos, Seurahuone, National Theatre, Ateneum, Citycenter / Makkaratalo, Kaivotalo,
              Aikatalo, and Rautatientori in one pure Kerros DSL project.
            </p>
            <span className="home-card-footer">
              <span className="home-open">
                Open in Code Mode
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          <button className="home-card demo" onClick={() => void openTampereStation()}>
            <span className="home-card-icon">
              <Building2 size={26} />
            </span>
            <strong>Tampere Railway Station · Code-First DSL</strong>
            <p>
              100% pure Kerros DSL model of Tampereen rautatieasema (1936, Eero Seppälä &amp; Otto Flodin; 36 m Clock
              Tower by Aulis Blomstedt) on its exact Rautatienkatu footprint: double-height Asemahalli concourse,
              Asematunneli underpass, track platforms, cantilevered canopies, distinct portal types and 4-sided clock
              tower.
            </p>
            <span className="home-card-footer">
              <span className="home-open">
                Open in Code Mode
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          <button className="home-card demo" onClick={() => void openStockmannDsl()}>
            <span className="home-card-icon">
              <Building2 size={26} />
            </span>
            <strong>Stockmann · Code-First DSL</strong>
            <p>
              100% pure Kerros DSL edition of the Helsinki flagship (Frosterus 1930 + Argos 1897): 11 authentic storeys
              from Herkku to Fazer 8th Floor, granite plinth, brick &amp; Argos sandstone facades, bronze-glass Valopiha
              balustrades, multi-material roofscape and Stockmann Clock awning — live-editable with zero post-passes.
            </p>
            <span className="home-card-footer">
              <span className="home-open">
                Open in Code Mode
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          <button className="home-card demo" onClick={() => void openCastle()}>
            <span className="home-card-icon">
              <Castle size={26} />
            </span>
            <strong>Olavinlinna · Code-First Castle</strong>
            <p>
              Finland&apos;s 1475 medieval island fortress authored in Kerros DSL on its real Savonlinna footprint —
              three 4-storey round towers with slate spires, Kuninkaansali &amp; Ritarisali, star bastions and open-air
              courtyards over Lake Saimaa.
            </p>
            <span className="home-card-footer">
              <span className="home-open">
                Open in Code Mode
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          <BackroomsCard onOpen={openBackrooms} />
          <button className="home-card demo" onClick={() => void openSilo()}>
            <span className="home-card-icon">
              <Layers3 size={26} />
            </span>
            <strong>The Silo · Hakaniemi</strong>
            <p>
              A fictional hundred-level underground silo beneath Ympyrätalo — a great spiral staircase in the shaft,
              landing bridges and ring rooms all the way down.
            </p>
            <span className="home-card-footer">
              <span className="home-open">
                Open
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          {DEMOS.map(demo => (
            <button key={demo.title} className="home-card demo" onClick={() => void openDemo()}>
              <span className="home-card-icon">
                <demo.icon size={26} />
              </span>
              <strong>{demo.title}</strong>
              <p>{demo.text}</p>
              <span className="home-card-footer">
                <span className="home-open">
                  Open
                  <ArrowRight size={15} />
                </span>
              </span>
            </button>
          ))}
          <button className="home-card ghost" onClick={() => void openOsmMapImport()}>
            <span className="home-card-icon plain">
              <Landmark size={26} />
            </span>
            <strong>Import from map (OSM)</strong>
            <p>Click any building on the 2D or 3D vector map to generate editable Kerros DSL from OpenStreetMap.</p>
            <span className="home-card-footer">
              <span className="home-open">
                Pick a building
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          <button className="home-card ghost" onClick={() => void openNewCodeProject()}>
            <span className="home-card-icon plain">
              <Code2 size={26} />
            </span>
            <strong>New code-first project</strong>
            <p>Author a declarative Floorplan DSL project whose source code is stored inside the project file.</p>
            <span className="home-card-footer">
              <span className="home-open">
                Create in Code Mode
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          <button className="home-card ghost" onClick={() => void openBlank()}>
            <span className="home-card-icon plain">
              <Plus size={26} />
            </span>
            <strong>New blank site</strong>
            <p>Start from an empty parcel in Helsinki and import your own footprints and drawings.</p>
            <span className="home-card-footer">
              <span className="home-open">
                Create
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
          <button className="home-card ghost" onClick={() => fileInput.current?.click()}>
            <span className="home-card-icon plain">
              <UploadCloud size={26} />
            </span>
            <strong>Open a project file</strong>
            <p>Import a portable Kerros JSON export (including embedded DSL &amp; drawings) or a .dsl source file.</p>
            <span className="home-card-footer">
              <span className="home-open">
                Browse
                <ArrowRight size={15} />
              </span>
            </span>
          </button>
        </div>
        <input
          ref={fileInput}
          type="file"
          hidden
          accept=".json,.dsl,.kerros"
          onChange={e => {
            const file = e.target.files?.[0];
            if (file) void openFile(file);
            e.target.value = '';
          }}
        />
        {saved.length > 0 && (
          <section className="home-saved">
            <h2>Saved in this browser</h2>
            {saved.map(p => (
              <div className="home-row" key={p.id}>
                <button className="home-row-main" onClick={() => openSaved(p.id)}>
                  <span className="home-row-icon">
                    <Building2 size={18} />
                  </span>
                  <span>
                    {p.name}
                    <small>
                      Edited {new Date(p.updatedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}
                    </small>
                  </span>
                </button>
                <button
                  className="button secondary small"
                  title="Open without editing tools"
                  onClick={() => openSaved(p.id, true)}
                >
                  <Eye size={14} />
                  View
                </button>
                <button
                  className="icon-button"
                  aria-label={`Duplicate ${p.name}`}
                  title="Duplicate project with cleared feed bindings"
                  onClick={() => duplicate(p.id)}
                >
                  <Copy size={16} />
                </button>
                {confirmDelete === p.id ? (
                  <button
                    className="button danger small"
                    onClick={() => {
                      adapters.projects
                        .delete(p.id)
                        .then(refresh)
                        .catch(() => setError('Could not delete the project.'));
                      setConfirmDelete(null);
                    }}
                  >
                    Really delete?
                  </button>
                ) : (
                  <button
                    className="icon-button"
                    aria-label={`Delete ${p.name}`}
                    title="Delete project"
                    onClick={() => setConfirmDelete(p.id)}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            ))}
          </section>
        )}
        <p className="home-footnote">
          Drop a project file anywhere on this page to open it. Projects save automatically in this browser; use Export
          inside the editor for a portable backup.
        </p>
      </main>
      {error && (
        <div className="toast" role="alert">
          <CircleAlert size={18} />
          <span>{error}</span>
          <button aria-label="Dismiss" onClick={() => setError('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

// Trackpad pinches arrive as ctrl+wheel (and Safari gesture events); stop them from zooming the
// whole page when they land on panels or overlay symbols instead of the map canvas.
document.addEventListener(
  'wheel',
  e => {
    if (e.ctrlKey) e.preventDefault();
  },
  { passive: false },
);
for (const type of ['gesturestart', 'gesturechange', 'gestureend'])
  document.addEventListener(type, e => e.preventDefault());

createRoot(document.getElementById('root')!).render(
  <KerrosThemeProvider>
    <Home />
  </KerrosThemeProvider>,
);
