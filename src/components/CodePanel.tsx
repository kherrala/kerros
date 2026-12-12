import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Code2,
  Download,
  Landmark,
  Play,
  Radio,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  compileDsl,
  describeProject,
  DSL_REFERENCE,
  DSL_TEMPLATES,
  exportArchitecturalDxf,
  exportArchitecturalPdf,
  exportArchitecturalSvg,
  lintProject,
  projectToDsl,
  type DslDiagnostic,
  type LintDiagnostic,
} from '../dsl';
import type { ProjectDocument } from '../model/types';

export type BridgeStatus = 'off' | 'connecting' | 'connected' | 'error';

export interface CodePanelProps {
  project: ProjectDocument;
  floorId?: string | null;
  editing: boolean;
  source: string;
  onSourceChange: (source: string) => void;
  diverged: boolean;
  onApplyProject: (next: ProjectDocument, source: string, opts?: { basemap?: 'plan' | 'host' }) => Promise<void> | void;
  onClose: () => void;
  canPickFromMap?: boolean;
  pickingFromMap?: boolean;
  onTogglePickFromMap?: () => void;
  bridgeEnabled?: boolean;
  bridgeStatus?: BridgeStatus;
  bridgeError?: string | null;
  onToggleBridge?: (enabled: boolean) => void;
}

export function CodePanel({
  project,
  floorId,
  editing,
  source,
  onSourceChange,
  diverged,
  onApplyProject,
  onClose,
  canPickFromMap = false,
  pickingFromMap = false,
  onTogglePickFromMap,
  bridgeEnabled = false,
  bridgeStatus = 'off',
  bridgeError = null,
  onToggleBridge,
}: CodePanelProps) {
  const [autoRun, setAutoRun] = useState(true);
  const [showRef, setShowRef] = useState(false);
  const [diagnostics, setDiagnostics] = useState<DslDiagnostic[]>([]);
  const [running, setRunning] = useState(false);
  const [panelWidth, setPanelWidth] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('kerros.codePanelWidth'));
      if (Number.isFinite(saved) && saved >= 320) return saved;
    } catch {
      /* ignore storage errors */
    }
    return 460;
  });
  const [resizing, setResizing] = useState(false);
  const lastCompiledRef = useRef<string>(source);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const gutterRef = useRef<HTMLDivElement | null>(null);

  const syncGutterScroll = useCallback(() => {
    const ta = textareaRef.current;
    const gutter = gutterRef.current;
    if (ta && gutter) gutter.scrollTop = ta.scrollTop;
  }, []);

  useEffect(() => {
    syncGutterScroll();
  }, [source, showRef, syncGutterScroll]);

  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = panelWidth;
    setResizing(true);
    const onMove = (ev: PointerEvent) => {
      const maxW = Math.max(420, Math.round(window.innerWidth * 0.78));
      const next = Math.max(320, Math.min(maxW, startW + (startX - ev.clientX)));
      setPanelWidth(next);
    };
    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setResizing(false);
      const maxW = Math.max(420, Math.round(window.innerWidth * 0.78));
      const finalW = Math.max(320, Math.min(maxW, startW + (startX - ev.clientX)));
      try {
        localStorage.setItem('kerros.codePanelWidth', String(finalW));
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Seed the code buffer from stored project DSL or decompile the current plan the first time Code Mode opens.
  useEffect(() => {
    if (source) return;
    const initialDsl = project.dsl?.source || projectToDsl(project);
    lastCompiledRef.current = initialDsl;
    onSourceChange(initialDsl);
  }, [source, project, onSourceChange]);

  const description = useMemo(() => describeProject(project), [project]);
  const lintWarnings: LintDiagnostic[] = useMemo(() => lintProject(project), [project]);

  const compileAndApply = useCallback(
    async (text: string) => {
      if (!editing) return;
      setRunning(true);
      try {
        const result = compileDsl(text, {
          projectId: project.id,
          defaultOrigin: project.origin,
          defaultDatum: project.datum,
        });
        setDiagnostics(result.diagnostics);
        if (result.ok) {
          lastCompiledRef.current = text;
          await onApplyProject(result.project, text, result.basemap ? { basemap: result.basemap } : undefined);
        }
      } finally {
        setRunning(false);
      }
    },
    [editing, onApplyProject, project.datum, project.id, project.origin],
  );

  // Keep lastCompiledRef in sync whenever the host applies compiled DSL (e.g. OSM import or bridge)
  // so the debounced auto-run does not re-compile and snap floor/camera state 350 ms later.
  useEffect(() => {
    if (source && project.dsl?.source === source) {
      lastCompiledRef.current = source;
    }
  }, [source, project.dsl?.source]);

  // Live auto-compile (debounced) when autoRun is enabled
  useEffect(() => {
    if (!autoRun || !editing || !source.trim() || source === lastCompiledRef.current || diverged) return;
    const timer = window.setTimeout(() => {
      void compileAndApply(source);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [autoRun, editing, source, diverged, compileAndApply]);

  const handleSnapshot = () => {
    const dsl = projectToDsl(project);
    lastCompiledRef.current = dsl;
    setDiagnostics([]);
    onSourceChange(dsl);
  };

  const triggerDownload = (content: BlobPart, filename: string, mime: string) => {
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const slugName = (project.name || 'kerros-plan')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const handleExportSvg = () => {
    const svg = exportArchitecturalSvg(project, {
      floorId,
      allFloors: project.floors.length > 1,
      dimensionUnits: 'm',
    });
    triggerDownload(svg, `${slugName || 'floorplan'}.svg`, 'image/svg+xml;charset=utf-8');
  };

  const handleExportDxf = () => {
    const dxf = exportArchitecturalDxf(project, { floorId, dimensionUnits: 'm' });
    triggerDownload(dxf, `${slugName || 'floorplan'}.dxf`, 'application/dxf');
  };

  const handleExportDsl = () => {
    triggerDownload(source, `${slugName || 'floorplan'}.dsl`, 'text/plain;charset=utf-8');
  };

  const handleExportPdf = () => {
    const bytes = exportArchitecturalPdf(project, {
      allFloors: project.floors.length > 1,
      floorId: project.floors.length > 1 ? undefined : floorId,
      paperSize: 'A3',
      dimensionUnits: 'm',
    });
    triggerDownload(bytes as Uint8Array<ArrayBuffer>, `${slugName || 'floorplan'}.pdf`, 'application/pdf');
  };

  const handleTemplate = (key: string) => {
    const tpl = DSL_TEMPLATES[key];
    if (!tpl) return;
    onSourceChange(tpl.source);
    void compileAndApply(tpl.source);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      void compileAndApply(source);
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const next = `${source.slice(0, start)}  ${source.slice(end)}`;
      onSourceChange(next);
      requestAnimationFrame(() => {
        el.selectionStart = el.selectionEnd = start + 2;
      });
    }
  };

  const errors = diagnostics.filter(d => d.severity === 'error');
  const dslWarnings = diagnostics.filter(d => d.severity === 'warning');
  const lineCount = useMemo(() => {
    if (!source) return 1;
    let n = 1;
    for (let i = 0; i < source.length; i++) if (source.charCodeAt(i) === 10) n++;
    return n;
  }, [source]);
  const gutterText = useMemo(() => {
    let out = '1';
    for (let i = 2; i <= lineCount; i++) out += `\n${i}`;
    return out;
  }, [lineCount]);

  return (
    <aside
      className={`inspector code-panel ${resizing ? 'resizing' : ''}`}
      style={{ width: panelWidth }}
      aria-label="Floorplan DSL code editor"
    >
      <div
        className="code-panel-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize code editor panel"
        title="Drag to resize · Double-click to reset width"
        onPointerDown={startResize}
        onDoubleClick={() => {
          setPanelWidth(460);
          try {
            localStorage.setItem('kerros.codePanelWidth', '460');
          } catch {
            /* ignore */
          }
        }}
      />
      <div className="inspector-head code-panel-head">
        <div className="code-panel-title">
          <Code2 size={16} />
          <h2>Code</h2>
          {errors.length > 0 ? (
            <span className="code-badge code-badge-error">
              <XCircle size={12} /> {errors.length} error{errors.length > 1 ? 's' : ''}
            </span>
          ) : (
            <span
              className="code-badge code-badge-ok"
              title={
                project.dsl?.authoring === 'code' ? 'DSL source is saved inside this project file' : 'Ready to compile'
              }
            >
              <CheckCircle2 size={12} /> {project.dsl?.authoring === 'code' ? 'Code-first' : 'Ready'}
            </span>
          )}
        </div>
        <button className="icon-button" aria-label="Close code panel" title="Close" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      <div className="code-toolbar">
        <button
          className="code-run-btn"
          disabled={!editing || running}
          title="Compile and rebuild plan (Cmd/Ctrl+Enter)"
          onClick={() => void compileAndApply(source)}
        >
          <Play size={13} />
          Run
        </button>
        <label className="code-toggle" title="Automatically rebuild the plan while typing">
          <input type="checkbox" checked={autoRun} onChange={e => setAutoRun(e.target.checked)} disabled={!editing} />
          <span>Live</span>
        </label>
        <button className="code-tool-btn" title="Decompile current visual plan into DSL" onClick={handleSnapshot}>
          <RefreshCw size={13} />
          From plan
        </button>
        {canPickFromMap && onTogglePickFromMap && (
          <button
            className={`code-tool-btn${pickingFromMap ? ' active' : ''}`}
            title="Click any building on the 2D or 3D map to generate Kerros DSL from OpenStreetMap + basemap"
            onClick={onTogglePickFromMap}
          >
            <Landmark size={13} />
            {pickingFromMap ? 'Click a building…' : 'OSM from map'}
          </button>
        )}
        <select
          className="code-template-select"
          aria-label="Load DSL template"
          value=""
          disabled={!editing}
          onChange={e => handleTemplate(e.target.value)}
        >
          <option value="" disabled>
            Templates…
          </option>
          {Object.entries(DSL_TEMPLATES).map(([key, tpl]) => (
            <option key={key} value={key}>
              {tpl.label}
            </option>
          ))}
        </select>
        <button
          className="code-tool-btn"
          title="Download dimensioned architectural SVG sheet"
          onClick={handleExportSvg}
        >
          <Download size={13} />
          SVG
        </button>
        <button
          className="code-tool-btn"
          title="Download AutoCAD R12 DXF drawing for the active floor"
          onClick={handleExportDxf}
        >
          <Download size={13} />
          DXF
        </button>
        <button
          className="code-tool-btn"
          title="Download multi-page vector architectural PDF (ISO A3 landscape)"
          onClick={handleExportPdf}
        >
          <Download size={13} />
          PDF
        </button>
        <button className="code-tool-btn" title="Download raw Floorplan DSL source (.dsl)" onClick={handleExportDsl}>
          <Download size={13} />
          DSL
        </button>
        <button
          className={`code-tool-btn ${showRef ? 'active' : ''}`}
          title="Toggle DSL syntax reference"
          onClick={() => setShowRef(v => !v)}
        >
          <BookOpen size={13} />
        </button>
      </div>

      {onToggleBridge && (
        <div className="code-bridge-bar">
          <button
            className={`code-bridge-btn ${bridgeStatus === 'connected' ? 'connected' : ''}`}
            onClick={() => onToggleBridge(!bridgeEnabled)}
            title="Connect this editor tab to the local Kerros MCP bridge so external AI agents can live-edit and inspect this plan"
          >
            <Radio size={13} />
            <span>
              MCP bridge:{' '}
              {bridgeStatus === 'connected'
                ? 'Live'
                : bridgeStatus === 'connecting'
                  ? 'Connecting…'
                  : bridgeStatus === 'error'
                    ? 'Unavailable'
                    : 'Off'}
            </span>
          </button>
          {bridgeError && <span className="code-bridge-err">{bridgeError}</span>}
        </div>
      )}

      {diverged && (
        <div className="code-banner">
          <span>Plan was edited visually. Run to rebuild from code, or click From plan to sync.</span>
        </div>
      )}

      {showRef ? (
        <pre className="code-reference">{DSL_REFERENCE}</pre>
      ) : (
        <div className="code-editor-wrap">
          <div
            ref={gutterRef}
            className="code-gutter"
            aria-hidden="true"
            onWheel={e => {
              const ta = textareaRef.current;
              if (!ta) return;
              ta.scrollTop += e.deltaY;
              syncGutterScroll();
            }}
          >
            <pre style={{ margin: 0, font: 'inherit', lineHeight: 'inherit' }}>{gutterText}</pre>
          </div>
          <textarea
            ref={textareaRef}
            className="code-textarea"
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
            autoCorrect="off"
            readOnly={!editing}
            value={source}
            onChange={e => onSourceChange(e.target.value)}
            onScroll={syncGutterScroll}
            onKeyDown={handleKeyDown}
            placeholder={
              'floor ground "Ground Floor" elevation 0m height 3.2m {\n  room lobby "Lobby" at (0, 0) size 6m x 4m\n}'
            }
          />
        </div>
      )}

      <div className="code-footer">
        <div className="code-summary">{description.summary}</div>

        {(errors.length > 0 || dslWarnings.length > 0 || lintWarnings.length > 0) && (
          <div className="code-diagnostics">
            {errors.map((d, idx) => (
              <div key={`e-${idx}`} className="code-diag code-diag-error">
                <XCircle size={13} />
                <span>
                  <strong>
                    L{d.line}:{d.column}
                  </strong>{' '}
                  {d.message}
                </span>
              </div>
            ))}
            {dslWarnings.map((d, idx) => (
              <div key={`w-${idx}`} className="code-diag code-diag-warn">
                <AlertTriangle size={13} />
                <span>
                  <strong>
                    L{d.line}:{d.column}
                  </strong>{' '}
                  {d.message}
                </span>
              </div>
            ))}
            {lintWarnings.map((w, idx) => (
              <div key={`l-${idx}`} className="code-diag code-diag-warn">
                <AlertTriangle size={13} />
                <span>
                  <strong>{w.code}</strong> {w.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
