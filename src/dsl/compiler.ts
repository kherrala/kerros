import {
  barrierEnds,
  centroid,
  closeRing,
  distance,
  geoOrigin,
  objectArea,
  openRing,
  pointInRing,
  rectangle,
  segmentProjection,
} from '../model/geometry';
import {
  addBoundaryHole,
  addVirtualBoundary,
  bindSpaceToRegion,
  boundaryRegionAt,
  normalizeBoundaries,
} from '../model/boundaries';
import { createObject, emptyProject } from '../model/factory';
import { refreshPortals } from '../model/inference';
import { EXTERIOR_PRESETS, type ExteriorPreset } from '../model/materials';
import { addZone, nestZone } from '../model/ontology';
import {
  AMBIENCE_PRESETS,
  OBJECT_KINDS,
  isArea,
  type AmbiencePreset,
  type Building,
  type BuildingPart,
  type Floor,
  type MaterialKind,
  type ModelKind,
  type ObjectKind,
  type Point,
  type ProjectViewDefaults,
  type Ring,
  type RoofSection,
  type SiteObject,
} from '../model/types';
import { transact } from '../model/validate';
import { describeProject, lintProject } from './analyze';
import {
  parseDsl,
  type BuildingPartStmt,
  type CondExpr,
  type ExpectStmt,
  type Expr,
  type FloorItem,
  type FloorStmt,
  type GridStmt,
  type HoleStmt,
  type ObjectStmt,
  type OpeningStmt,
  type PassageOpeningStmt,
  type PointExpr,
  type PortalStmt,
  type ProjectStmt,
  type RoomAnchor,
  type RoomStmt,
  type RoofStmt,
  type Side,
  type SlopeStmt,
  type TemplateStmt,
  type TopItem,
  type VerticalStmt,
  type ZoneStmt,
} from './parser';
import type { DslCompileOptions, DslCompileResult, DslDiagnostic, DslSymbolMap } from './types';

const MATERIALS = /*#__PURE__*/ new Set<string>([
  'brick',
  'stone',
  'plaster',
  'timber',
  'concrete',
  'glass',
  'metal',
  'oak',
  'tile',
  'terrazzo',
  'grass',
  'paving',
  'carpet',
  'wallpaper',
]);
const MODELS = /*#__PURE__*/ new Set<string>([
  'bed',
  'sofa',
  'dining',
  'cabinet',
  'counter',
  'toilet',
  'basin',
  'shower',
  'sauna',
  'tree',
  'shrub',
  'lamp',
  'car',
  'chimney',
  'vent',
  'post',
  'column',
  'canopy',
  'sign',
  'clock',
  'vitrine',
]);
const STAIR_MODELS = /*#__PURE__*/ new Set<string>(['straight', 'switchback', 'dogleg', 'spiral', 'escalator']);
const DOOR_SIDES = /*#__PURE__*/ new Set<string>(['front', 'back', 'left', 'right']);
const SYMBOLS = /*#__PURE__*/ new Set<string>([
  'personnel',
  'service',
  'driveway',
  'parking',
  'assembly',
  'info',
  'aed',
  'extinguisher',
  'firstaid',
  'exit',
  'firealarm',
]);
const OBJECT_KIND_SET = /*#__PURE__*/ new Set<string>(OBJECT_KINDS);
const AMBIENCE_SET = /*#__PURE__*/ new Set<string>(AMBIENCE_PRESETS);

type Scope = Map<string, number | string>;

interface ResolvedRoom {
  scope: Scope;
  stmt: RoomStmt;
  id: string;
  key: string;
  name: string;
  bbox: { minX: number; minY: number; maxX: number; maxY: number };
  ring: Ring;
  interiorPoint: Point;
  sides: Record<Side, [Point, Point]>;
  openSides: Set<Side>;
}

interface WallIntent {
  a: Point;
  b: Point;
  kind: 'wall' | 'fence';
  thickness: number;
  height: number;
  material?: MaterialKind;
  color?: string;
  wallId?: string;
}

interface BoundaryIntent {
  a: Point;
  b: Point;
  wallId?: string;
}

const DEFAULT_ORIGIN: [number, number] = [24.938, 60.169];
const EPS = 1e-4;

function interpolate(text: string, scope: Scope): string {
  return text.replace(/\{([A-Za-z_][A-Za-z0-9_-]*)\}/g, (match, name: string) => {
    const val = scope.get(name);
    return val !== undefined ? String(val) : match;
  });
}

function evalExpr(
  expr: Expr,
  scope: Scope,
  diagnostics: DslDiagnostic[],
): { value: number | string; unit?: string } | null {
  switch (expr.kind) {
    case 'number':
      return { value: expr.value, unit: expr.unit };
    case 'string':
      return { value: interpolate(expr.value, scope) };
    case 'ident': {
      const val = scope.get(expr.name);
      if (val === undefined) {
        diagnostics.push({
          severity: 'error',
          code: 'E_UNDEFINED_VAR',
          message: `Undefined variable '${expr.name}'.`,
          line: expr.line,
          column: expr.column,
        });
        return null;
      }
      return { value: val };
    }
    case 'unary': {
      const inner = evalExpr(expr.operand, scope, diagnostics);
      if (!inner || typeof inner.value !== 'number') {
        diagnostics.push({
          severity: 'error',
          code: 'E_TYPE',
          message: 'Unary minus requires a numeric expression.',
          line: expr.line,
          column: expr.column,
        });
        return null;
      }
      return { value: -inner.value, unit: inner.unit };
    }
    case 'binary': {
      const l = evalExpr(expr.left, scope, diagnostics);
      const r = evalExpr(expr.right, scope, diagnostics);
      if (!l || !r || typeof l.value !== 'number' || typeof r.value !== 'number') {
        diagnostics.push({
          severity: 'error',
          code: 'E_TYPE',
          message: `Operator '${expr.op}' requires numeric operands.`,
          line: expr.line,
          column: expr.column,
        });
        return null;
      }
      if (expr.op === '/' && Math.abs(r.value) < 1e-12) {
        diagnostics.push({
          severity: 'error',
          code: 'E_DIV_ZERO',
          message: 'Division by zero.',
          line: expr.line,
          column: expr.column,
        });
        return null;
      }
      const value =
        expr.op === '+'
          ? l.value + r.value
          : expr.op === '-'
            ? l.value - r.value
            : expr.op === '*'
              ? l.value * r.value
              : l.value / r.value;
      return { value, unit: l.unit ?? r.unit };
    }
  }
}

function evalNum(expr: Expr | undefined, scope: Scope, diagnostics: DslDiagnostic[], fallback?: number): number {
  if (!expr) return fallback ?? 0;
  const res = evalExpr(expr, scope, diagnostics);
  if (!res || typeof res.value !== 'number' || !Number.isFinite(res.value)) {
    if (res) {
      diagnostics.push({
        severity: 'error',
        code: 'E_TYPE',
        message: 'Expected a finite numeric value.',
        line: expr.line,
        column: expr.column,
      });
    }
    return fallback ?? 0;
  }
  return res.value;
}

function evalPoint(pt: PointExpr, scope: Scope, diagnostics: DslDiagnostic[]): Point {
  return [evalNum(pt.x, scope, diagnostics, 0), evalNum(pt.y, scope, diagnostics, 0)];
}

/** Subtract collinear boundary spans from a wall segment, returning surviving wall pieces. */
function subtractBoundaries(wall: WallIntent, boundaries: BoundaryIntent[]): [Point, Point][] {
  const L = distance(wall.a, wall.b);
  if (L < EPS) return [];
  const ux = (wall.b[0] - wall.a[0]) / L;
  const uy = (wall.b[1] - wall.a[1]) / L;
  let spans: [number, number][] = [[0, L]];

  for (const b of boundaries) {
    const dax = b.a[0] - wall.a[0];
    const day = b.a[1] - wall.a[1];
    const dbx = b.b[0] - wall.a[0];
    const dby = b.b[1] - wall.a[1];
    const perpA = Math.abs(dax * uy - day * ux);
    const perpB = Math.abs(dbx * uy - dby * ux);
    if (perpA > 1e-3 || perpB > 1e-3) continue;
    const t0 = dax * ux + day * uy;
    const t1 = dbx * ux + dby * uy;
    const lo = Math.max(0, Math.min(t0, t1));
    const hi = Math.min(L, Math.max(t0, t1));
    if (hi - lo < 1e-3) continue;

    const nextSpans: [number, number][] = [];
    for (const [s0, s1] of spans) {
      if (hi <= s0 + EPS || lo >= s1 - EPS) {
        nextSpans.push([s0, s1]);
      } else {
        if (lo > s0 + 0.01) nextSpans.push([s0, lo]);
        if (hi < s1 - 0.01) nextSpans.push([hi, s1]);
      }
    }
    spans = nextSpans;
    if (!spans.length) break;
  }

  return spans.map(([s0, s1]) => [
    [wall.a[0] + ux * s0, wall.a[1] + uy * s0],
    [wall.a[0] + ux * s1, wall.a[1] + uy * s1],
  ]);
}

function roomBBox(ring: Ring) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY };
}

function interiorSample(ring: Ring): Point {
  const c = centroid(ring);
  if (pointInRing(c, ring)) return c;
  // Fallback for concave polygons: scan grid inside bbox
  const { minX, minY, maxX, maxY } = roomBBox(ring);
  for (let gy = 1; gy <= 9; gy++) {
    for (let gx = 1; gx <= 9; gx++) {
      const p: Point = [minX + ((maxX - minX) * gx) / 10, minY + ((maxY - minY) * gy) / 10];
      if (pointInRing(p, ring)) return p;
    }
  }
  return c;
}

function humanizeId(id: string): string {
  return id
    .replace(/[_-]+/g, ' ')
    .trim()
    .replace(/\b\w/g, c => c.toUpperCase());
}

const FACING_BEARING: Record<Side, number> = {
  south: 0,
  west: 90,
  north: 180,
  east: 270,
};

const MODEL_DEFAULT_SIZE: Record<string, [number, number, number]> = {
  bed: [1.8, 2.0, 0.65],
  sofa: [2.2, 0.9, 0.85],
  dining: [2.0, 1.0, 0.76],
  cabinet: [1.4, 0.5, 2.0],
  counter: [2.4, 0.65, 0.92],
  toilet: [0.5, 0.7, 0.8],
  basin: [0.6, 0.45, 0.85],
  shower: [1.0, 1.0, 2.1],
  sauna: [2.2, 1.0, 1.2],
  tree: [3.2, 3.2, 6.8],
  shrub: [1.4, 1.4, 1.15],
  lamp: [0.5, 0.5, 2.8],
  car: [4.5, 1.9, 1.5],
  chimney: [0.9, 0.9, 2.4],
  vent: [0.8, 0.8, 0.6],
  post: [0.25, 0.25, 3.0],
  column: [0.75, 0.75, 4.0],
  canopy: [8.0, 2.8, 0.38],
  sign: [6.0, 0.2, 0.9],
  clock: [0.95, 0.34, 0.95],
  vitrine: [2.8, 1.2, 1.15],
};

function evalCond(cond: CondExpr, scope: Scope, diagnostics: DslDiagnostic[]): boolean {
  const l = evalExpr(cond.left, scope, diagnostics);
  const r = evalExpr(cond.right, scope, diagnostics);
  if (!l || !r) return false;
  switch (cond.op) {
    case '==':
      return l.value === r.value;
    case '!=':
      return l.value !== r.value;
    case '<':
      return Number(l.value) < Number(r.value);
    case '<=':
      return Number(l.value) <= Number(r.value);
    case '>':
      return Number(l.value) > Number(r.value);
    case '>=':
      return Number(l.value) >= Number(r.value);
  }
}

function compareMetric(actual: number, op: CondExpr['op'], expected: number): boolean {
  const tol = 1e-3;
  switch (op) {
    case '==':
      return Math.abs(actual - expected) <= tol;
    case '!=':
      return Math.abs(actual - expected) > tol;
    case '<':
      return actual < expected - tol;
    case '<=':
      return actual <= expected + tol;
    case '>':
      return actual > expected + tol;
    case '>=':
      return actual >= expected - tol;
  }
}

/** Tessellate a circular arc in Y-up metres from `p0` to `p1` (returns points excluding `p0`, ending at exact `p1`). */
function tessellateArc(p0: Point, p1: Point, radius: number, cw: boolean, major: boolean, segments?: number): Point[] {
  const dx = p1[0] - p0[0];
  const dy = p1[1] - p0[1];
  const chord = Math.hypot(dx, dy);
  if (chord < EPS) return [p1];
  const half = chord / 2;
  const r = Math.max(Math.abs(radius), half);
  const h = Math.sqrt(Math.max(0, r * r - half * half));
  const mx = (p0[0] + p1[0]) / 2;
  const my = (p0[1] + p1[1]) / 2;
  // Left unit normal to p0 -> p1
  const nx = -dy / chord;
  const ny = dx / chord;
  // CCW minor arc curves right of chord -> center is on left (+1); CW minor -> center is on right (-1); major flips center side
  const sideSign = (cw ? -1 : 1) * (major ? -1 : 1);
  const cx = mx + nx * h * sideSign;
  const cy = my + ny * h * sideSign;
  const a0 = Math.atan2(p0[1] - cy, p0[0] - cx);
  const a1 = Math.atan2(p1[1] - cy, p1[0] - cx);
  let delta = a1 - a0;
  if (!cw) {
    while (delta <= 1e-9) delta += 2 * Math.PI;
  } else {
    while (delta >= -1e-9) delta -= 2 * Math.PI;
  }
  const arcLen = Math.abs(delta) * r;
  const nSegs =
    segments !== undefined
      ? Math.max(2, Math.min(96, Math.round(segments)))
      : Math.max(6, Math.min(48, Math.ceil(arcLen / 0.55)));
  const pts: Point[] = [];
  for (let k = 1; k < nSegs; k++) {
    const ang = a0 + (delta * k) / nSegs;
    pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]);
  }
  pts.push(p1);
  return pts;
}

/** Find the longest collinear shared edge overlap between two resolved rooms. */
function sharedRoomEdge(a: ResolvedRoom, b: ResolvedRoom): [Point, Point] | null {
  const edgesOf = (r: ResolvedRoom): [Point, Point][] => {
    const pts = openRing(r.ring);
    return pts.map((p, i) => [p, pts[(i + 1) % pts.length]]);
  };
  let best: { span: [Point, Point]; len: number } | null = null;
  for (const [a0, a1] of edgesOf(a)) {
    const L = distance(a0, a1);
    if (L < EPS) continue;
    const ux = (a1[0] - a0[0]) / L;
    const uy = (a1[1] - a0[1]) / L;
    for (const [b0, b1] of edgesOf(b)) {
      const p0 = Math.abs((b0[0] - a0[0]) * uy - (b0[1] - a0[1]) * ux);
      const p1 = Math.abs((b1[0] - a0[0]) * uy - (b1[1] - a0[1]) * ux);
      if (p0 > 0.05 || p1 > 0.05) continue;
      const t0 = (b0[0] - a0[0]) * ux + (b0[1] - a0[1]) * uy;
      const t1 = (b1[0] - a0[0]) * ux + (b1[1] - a0[1]) * uy;
      const lo = Math.max(0, Math.min(t0, t1));
      const hi = Math.min(L, Math.max(t0, t1));
      const overlap = hi - lo;
      if (overlap > 0.05 && (!best || overlap > best.len)) {
        best = {
          len: overlap,
          span: [
            [a0[0] + ux * lo, a0[1] + uy * lo],
            [a0[0] + ux * hi, a0[1] + uy * hi],
          ],
        };
      }
    }
  }
  return best ? best.span : null;
}

/** Resolve room-anchored placement (`in <room> [against <side>] [at <pct%>|center] [margin <len>]`). */
function resolveRoomAnchor(
  anchor: RoomAnchor,
  roomMap: Map<string, ResolvedRoom>,
  width: number,
  depth: number,
  explicitRotation: number | undefined,
  scope: Scope,
  diagnostics: DslDiagnostic[],
  line: number,
  column: number,
): { position: Point; rotation: number } | null {
  const rKey = interpolate(anchor.room, scope);
  const room = roomMap.get(rKey);
  if (!room) {
    diagnostics.push({
      severity: 'error',
      code: 'E_UNKNOWN_ROOM',
      message: `Placement references unknown room '${rKey}'.`,
      line,
      column,
    });
    return null;
  }
  if (!anchor.against) {
    return { position: room.interiorPoint, rotation: explicitRotation ?? 0 };
  }
  const margin = anchor.margin ? evalNum(anchor.margin, scope, diagnostics, 0) : 0.05;
  const wallInset = 0.12 + margin; // half wall thickness + clearance
  const { minX, minY, maxX, maxY } = room.bbox;
  const sideLen = anchor.against === 'north' || anchor.against === 'south' ? maxX - minX : maxY - minY;
  let alongDist = sideLen / 2;
  if (anchor.at && anchor.at !== 'center') {
    const ev = evalExpr(anchor.at, scope, diagnostics);
    if (ev && typeof ev.value === 'number') {
      alongDist = ev.unit === '%' ? (ev.value / 100) * sideLen : ev.value;
    }
  }
  // Keep object inside the room's clear width along the wall
  const halfSpan = width / 2 + wallInset;
  alongDist = Math.max(halfSpan, Math.min(sideLen - halfSpan, alongDist));

  if (anchor.against === 'south') {
    return { position: [minX + alongDist, minY + wallInset + depth / 2], rotation: explicitRotation ?? 0 };
  }
  if (anchor.against === 'north') {
    return { position: [minX + alongDist, maxY - wallInset - depth / 2], rotation: explicitRotation ?? 180 };
  }
  if (anchor.against === 'west') {
    return { position: [minX + wallInset + depth / 2, minY + alongDist], rotation: explicitRotation ?? -90 };
  }
  // east
  return { position: [maxX - wallInset - depth / 2, minY + alongDist], rotation: explicitRotation ?? 90 };
}

function expandTopItems(
  items: TopItem[],
  scope: Scope,
  diagnostics: DslDiagnostic[],
  floorScopes: Map<FloorStmt, Scope>,
): TopItem[] {
  const out: TopItem[] = [];
  for (const item of items) {
    if (item.kind === 'let') {
      const val = evalExpr(item.expr, scope, diagnostics);
      if (val !== null) scope.set(item.name, val.value);
      continue;
    }
    if (item.kind === 'if') {
      const branch = evalCond(item.cond, scope, diagnostics) ? item.thenBody : item.elseBody;
      out.push(...expandTopItems(branch, new Map(scope), diagnostics, floorScopes));
      continue;
    }
    if (item.kind === 'for') {
      const start = Math.round(evalNum(item.from, scope, diagnostics, 0));
      const end = Math.round(evalNum(item.to, scope, diagnostics, -1));
      if (end - start > 500) {
        diagnostics.push({
          severity: 'error',
          code: 'E_LOOP_LIMIT',
          message: `For loop exceeds maximum 500 iterations (${start}..${end}).`,
          line: item.line,
          column: item.column,
        });
        continue;
      }
      for (let i = start; i <= end; i++) {
        const inner = new Map(scope);
        inner.set(item.variable, i);
        out.push(...expandTopItems(item.body, inner, diagnostics, floorScopes));
      }
      continue;
    }
    // Every iteration shares an AST. Give each floor a separate identity and keep
    // its lexical bindings for both the header and the later geometry passes.
    if (item.kind === 'floor') {
      const floor = { ...item, id: item.id === null ? null : interpolate(item.id, scope) };
      floorScopes.set(floor, scope);
      out.push(floor);
    } else out.push(item);
  }
  return out;
}

function expandFloorItems(
  items: FloorItem[],
  scope: Scope,
  templates: Map<string, TemplateStmt>,
  diagnostics: DslDiagnostic[],
  depth = 0,
): { item: FloorItem; scope: Scope }[] {
  const out: { item: FloorItem; scope: Scope }[] = [];
  for (const item of items) {
    if (item.kind === 'let') {
      const val = evalExpr(item.expr, scope, diagnostics);
      if (val !== null) scope.set(item.name, val.value);
      continue;
    }
    if (item.kind === 'if') {
      const branch = evalCond(item.cond, scope, diagnostics) ? item.thenBody : item.elseBody;
      out.push(...expandFloorItems(branch, new Map(scope), templates, diagnostics, depth));
      continue;
    }
    if (item.kind === 'use') {
      if (depth > 16) {
        diagnostics.push({
          severity: 'error',
          code: 'E_RECURSION',
          message: `Template '${item.name}' exceeded maximum nesting depth.`,
          line: item.line,
          column: item.column,
        });
        continue;
      }
      const tpl = templates.get(item.name);
      if (!tpl) {
        diagnostics.push({
          severity: 'error',
          code: 'E_UNKNOWN_TEMPLATE',
          message: `Unknown template '${item.name}'.`,
          line: item.line,
          column: item.column,
        });
        continue;
      }
      const inner = new Map(scope);
      for (let pi = 0; pi < tpl.params.length; pi++) {
        const argExpr = item.args[pi];
        if (!argExpr) {
          diagnostics.push({
            severity: 'error',
            code: 'E_TEMPLATE_ARGS',
            message: `Template '${item.name}' expects ${tpl.params.length} argument(s), got ${item.args.length}.`,
            line: item.line,
            column: item.column,
          });
          break;
        }
        const ev = evalExpr(argExpr, scope, diagnostics);
        if (ev !== null) inner.set(tpl.params[pi], ev.value);
      }
      out.push(...expandFloorItems(tpl.body, inner, templates, diagnostics, depth + 1));
      continue;
    }
    if (item.kind === 'points') {
      for (const [index, pt] of item.points.entries()) {
        const [x, y] = evalPoint(pt, scope, diagnostics);
        const inner = new Map(scope);
        inner.set(item.index, index);
        inner.set(item.x, x);
        inner.set(item.y, y);
        out.push(...expandFloorItems(item.body, inner, templates, diagnostics, depth));
      }
      continue;
    }
    if (item.kind === 'for') {
      const start = Math.round(evalNum(item.from, scope, diagnostics, 0));
      const end = Math.round(evalNum(item.to, scope, diagnostics, -1));
      if (end - start > 500) {
        diagnostics.push({
          severity: 'error',
          code: 'E_LOOP_LIMIT',
          message: `For loop exceeds maximum 500 iterations (${start}..${end}).`,
          line: item.line,
          column: item.column,
        });
        continue;
      }
      for (let i = start; i <= end; i++) {
        const inner = new Map(scope);
        inner.set(item.variable, i);
        out.push(...expandFloorItems(item.body, inner, templates, diagnostics, depth));
      }
      continue;
    }
    out.push({ item, scope: new Map(scope) });
  }
  return out;
}

/** Compile Kerros DSL source into a validated ProjectDocument. */
export function compileDsl(source: string, options: DslCompileOptions = {}): DslCompileResult {
  const parsed = parseDsl(source);
  const diagnostics: DslDiagnostic[] = [...parsed.diagnostics];
  if (diagnostics.some(d => d.severity === 'error')) {
    return { ok: false, diagnostics };
  }

  const rootScope: Scope = new Map();
  const floorScopes = new Map<FloorStmt, Scope>();
  const topItems = expandTopItems(parsed.items, rootScope, diagnostics, floorScopes);
  if (diagnostics.some(d => d.severity === 'error')) {
    return { ok: false, diagnostics };
  }

  const defaultWallThickness = options.defaultWallThickness ?? 0.2;
  const defaultFloorHeight = options.defaultFloorHeight ?? 3.2;

  const projectStmt = topItems.find((i): i is ProjectStmt => i.kind === 'project');
  const templates = new Map<string, TemplateStmt>();
  const rootGrid: { x: number[]; y: number[] } = { x: [], y: [] };
  for (const item of topItems) {
    if (item.kind === 'template') templates.set(item.name, item);
    if (item.kind === 'grid') {
      if (item.x) rootGrid.x = item.x.map(e => evalNum(e, rootScope, diagnostics, 0));
      if (item.y) rootGrid.y = item.y.map(e => evalNum(e, rootScope, diagnostics, 0));
    }
  }
  const originTuple = projectStmt?.origin;
  const facingBearing = projectStmt?.facing ? FACING_BEARING[projectStmt.facing] : undefined;
  const explicitBearing = projectStmt?.bearing
    ? evalNum(projectStmt.bearing, rootScope, diagnostics, 0)
    : facingBearing;
  const origin = originTuple
    ? geoOrigin(
        [evalNum(originTuple[0], rootScope, diagnostics), evalNum(originTuple[1], rootScope, diagnostics)],
        originTuple[2] ? evalNum(originTuple[2], rootScope, diagnostics) : (explicitBearing ?? 0),
      )
    : options.defaultOrigin
      ? geoOrigin(
          [options.defaultOrigin[0], options.defaultOrigin[1]],
          explicitBearing ?? options.defaultOrigin[2] ?? 0,
        )
      : geoOrigin(DEFAULT_ORIGIN, explicitBearing ?? 0);

  const projectName = projectStmt ? interpolate(projectStmt.name, rootScope) : 'Untitled plan';
  const datum = projectStmt?.datum
    ? interpolate(projectStmt.datum, rootScope)
    : (options.defaultDatum ?? 'Site ground level = 0 m');

  const base = emptyProject(origin, projectName, datum);
  if (options.projectId) base.id = options.projectId;
  base.description = projectStmt?.description ? interpolate(projectStmt.description, rootScope) : projectName;
  base.dsl = { source, authoring: 'code' };
  if (projectStmt) {
    const vd: ProjectViewDefaults = {};
    if (projectStmt.basemap !== undefined) vd.basemap = projectStmt.basemap;
    if (projectStmt.viewMode !== undefined) vd.mode = projectStmt.viewMode;
    if (projectStmt.cityBuildings !== undefined) vd.cityBuildings = projectStmt.cityBuildings;
    if (projectStmt.cadastre !== undefined) vd.cadastre = projectStmt.cadastre;
    if (projectStmt.showLabels !== undefined) vd.showLabels = projectStmt.showLabels;
    if (projectStmt.showPlan !== undefined) vd.showPlan = projectStmt.showPlan;
    if (projectStmt.excavation !== undefined) vd.excavation = projectStmt.excavation;
    if (projectStmt.coverage !== undefined) vd.coverage = projectStmt.coverage;
    if (projectStmt.lighting !== undefined) vd.lighting = projectStmt.lighting;
    if (projectStmt.cameraBearing !== undefined)
      vd.bearing = evalNum(projectStmt.cameraBearing, rootScope, diagnostics, 0);
    if (projectStmt.cameraPitch !== undefined) vd.pitch = evalNum(projectStmt.cameraPitch, rootScope, diagnostics, 50);
    if (Object.keys(vd).length) base.viewDefaults = vd;
  }

  const symbols: DslSymbolMap = {
    buildings: {},
    floors: {},
    rooms: {},
    walls: {},
    objects: {},
    zones: {},
  };

  // Collect buildings and floors
  const buildingStmts = topItems.filter(i => i.kind === 'building');
  const partStmts = topItems.filter((i): i is BuildingPartStmt => i.kind === 'part');
  const floorStmts = topItems.filter((i): i is FloorStmt => i.kind === 'floor');
  const zoneStmts = topItems.filter((i): i is ZoneStmt => i.kind === 'zone');
  const portalStmts = topItems.filter((i): i is PortalStmt => i.kind === 'portal');
  const roofStmts = topItems.filter((i): i is RoofStmt => i.kind === 'roof');
  const expectStmts = topItems.filter((i): i is ExpectStmt => i.kind === 'expect');

  const buildings: Building[] = [];
  const allPartStmts: BuildingPartStmt[] = [...partStmts];
  if (buildingStmts.length) {
    for (const b of buildingStmts) {
      const id = options.buildingId ? options.buildingId(b.id) : `b:${b.id}`;
      symbols.buildings[b.id] = id;
      const building: Building = { id, name: b.name ? interpolate(b.name, rootScope) : humanizeId(b.id) };
      if (b.sourceId !== undefined) building.sourceId = b.sourceId;
      if (b.metadata && Object.keys(b.metadata).length) building.metadata = { ...b.metadata };
      if (b.exterior) {
        if (Object.hasOwn(EXTERIOR_PRESETS, b.exterior)) {
          building.exteriorPreset = b.exterior as ExteriorPreset;
        } else {
          diagnostics.push({
            severity: 'warning',
            code: 'W_UNKNOWN_PRESET',
            message: `Unknown exterior preset '${b.exterior}'.`,
            line: b.line,
            column: b.column,
          });
        }
      }
      if (b.parts?.length) allPartStmts.push(...b.parts);
      buildings.push(building);
    }
  } else {
    buildings.push({ id: 'b:main', name: 'Main building' });
    symbols.buildings['main'] = 'b:main';
  }

  const defaultBuildingId = buildings[0].id;
  for (const ps of allPartStmts) {
    const bId = ps.building ? symbols.buildings[interpolate(ps.building, rootScope)] : defaultBuildingId;
    const building = buildings.find(b => b.id === bId);
    if (!building) {
      diagnostics.push({
        severity: 'error',
        code: 'E_UNKNOWN_BUILDING',
        message: `Building part '${ps.id}' references unknown building '${ps.building}'.`,
        line: ps.line,
        column: ps.column,
      });
      continue;
    }
    let footprint: Ring;
    if (ps.shape.mode === 'polygon') {
      footprint = closeRing(ps.shape.points.map(p => evalPoint(p, rootScope, diagnostics)));
    } else {
      const [x, y] = evalPoint(ps.shape.at, rootScope, diagnostics);
      const w = evalNum(ps.shape.width, rootScope, diagnostics, 4);
      const d = evalNum(ps.shape.depth, rootScope, diagnostics, 4);
      footprint = closeRing([
        [x, y],
        [x + w, y],
        [x + w, y + d],
        [x, y + d],
      ]);
    }
    const baseElev = ps.base ? evalNum(ps.base, rootScope, diagnostics, 0) : 0;
    const height = Math.max(0.2, evalNum(ps.height, rootScope, diagnostics, 3.2));
    const part: BuildingPart = {
      id: `bp:${ps.id}`,
      name: ps.name ? interpolate(ps.name, rootScope) : humanizeId(ps.id),
      footprint,
      base: baseElev,
      height,
      ...(ps.material && MATERIALS.has(ps.material) ? { material: ps.material as MaterialKind } : {}),
      ...(ps.color ? { color: ps.color } : {}),
      ...(ps.metadata ? { metadata: { ...ps.metadata } } : {}),
    };
    building.parts = [...(building.parts ?? []), part];
  }
  const floors: Floor[] = [];
  const namedFloors = floorStmts.filter(f => f.id !== null);
  let nextElevation = 0;

  if (namedFloors.length) {
    for (const f of namedFloors) {
      const scope = floorScopes.get(f)!;
      const key = f.id!;
      const id = options.floorId ? options.floorId(key) : `f:${key}`;
      if (symbols.floors[key]) {
        diagnostics.push({
          severity: 'error',
          code: 'E_DUPLICATE_FLOOR',
          message: `Duplicate floor id '${key}'.`,
          line: f.line,
          column: f.column,
        });
        continue;
      }
      symbols.floors[key] = id;
      const bId = f.building ? symbols.buildings[f.building] : defaultBuildingId;
      if (f.building && !bId) {
        diagnostics.push({
          severity: 'error',
          code: 'E_UNKNOWN_BUILDING',
          message: `Unknown building '${f.building}'.`,
          line: f.line,
          column: f.column,
        });
      }
      const height = f.height ? evalNum(f.height, scope, diagnostics, defaultFloorHeight) : defaultFloorHeight;
      const elevation = f.elevation ? evalNum(f.elevation, scope, diagnostics, nextElevation) : nextElevation;
      nextElevation = elevation + height;

      const floor: Floor = {
        id,
        buildingId: bId ?? defaultBuildingId,
        name: f.name ? interpolate(f.name, scope) : humanizeId(key),
        elevation,
        height,
        ...(f.mezzanine ? { mezzanine: true } : {}),
        ...(f.code ? { code: interpolate(f.code, scope) } : {}),
      };
      if (f.light) {
        floor.light = {
          kelvin: evalNum(f.light.kelvin, scope, diagnostics, 4000),
          level: evalNum(f.light.level, scope, diagnostics, 0.8),
          ...(f.light.tint ? { tint: f.light.tint } : {}),
        };
      }
      if (f.ambience) {
        if (AMBIENCE_SET.has(f.ambience.preset)) {
          floor.ambience = {
            preset: f.ambience.preset as AmbiencePreset,
            ...(f.ambience.level ? { level: evalNum(f.ambience.level, scope, diagnostics, 1) } : {}),
          };
        } else {
          diagnostics.push({
            severity: 'warning',
            code: 'W_UNKNOWN_AMBIENCE',
            message: `Unknown ambience preset '${f.ambience.preset}'.`,
            line: f.line,
            column: f.column,
          });
        }
      }
      floors.push(floor);
    }
  } else {
    floors.push({
      id: 'f:ground',
      buildingId: defaultBuildingId,
      name: 'Ground floor',
      elevation: 0,
      height: defaultFloorHeight,
    });
    symbols.floors['ground'] = 'f:ground';
  }

  base.buildings = buildings;
  base.floors = floors;
  for (const r of roofStmts) {
    const bId = r.building ? symbols.buildings[interpolate(r.building, rootScope)] : defaultBuildingId;
    const building = buildings.find(b => b.id === bId);
    if (!building) {
      diagnostics.push({
        severity: 'error',
        code: 'E_UNKNOWN_BUILDING',
        message: `Roof references unknown building '${r.building}'.`,
        line: r.line,
        column: r.column,
      });
      continue;
    }
    const floorId = r.floor
      ? symbols.floors[interpolate(r.floor, rootScope)]
      : ([...floors].filter(fl => fl.buildingId === building.id).sort((a, b) => b.elevation - a.elevation)[0]?.id ??
        floors[0]?.id);
    if (!floorId) {
      diagnostics.push({
        severity: 'error',
        code: 'E_UNKNOWN_FLOOR',
        message: `Roof references unknown floor '${r.floor}'.`,
        line: r.line,
        column: r.column,
      });
      continue;
    }
    const compiledSections: RoofSection[] = [];
    for (const sec of r.sections) {
      const eave = evalNum(sec.eave, rootScope, diagnostics, 3.2);
      const peak = evalNum(sec.peak, rootScope, diagnostics, eave + 2);
      if (sec.kind === 'cone' || sec.kind === 'dome' || sec.kind === 'onion') {
        let footprint: Ring;
        let center: Point;
        if (sec.shape) {
          if (sec.shape.mode === 'polygon') {
            footprint = closeRing(sec.shape.points.map(p => evalPoint(p, rootScope, diagnostics)));
          } else {
            const [x, y] = evalPoint(sec.shape.at, rootScope, diagnostics);
            const w = evalNum(sec.shape.width, rootScope, diagnostics, 4);
            const d = evalNum(sec.shape.depth, rootScope, diagnostics, 4);
            footprint = closeRing([
              [x, y],
              [x + w, y],
              [x + w, y + d],
              [x, y + d],
            ]);
          }
          center = centroid(openRing(footprint));
        } else {
          const [cx, cy] = evalPoint(sec.at!, rootScope, diagnostics);
          center = [cx, cy];
          const radius = Math.max(0.2, evalNum(sec.radius!, rootScope, diagnostics, 3));
          const segs = Math.max(
            6,
            Math.min(48, Math.round(sec.segments ? evalNum(sec.segments, rootScope, diagnostics, 20) : 20)),
          );
          const pts: Point[] = [];
          for (let k = 0; k < segs; k++) {
            const ang = (k / segs) * Math.PI * 2;
            pts.push([cx + Math.cos(ang) * radius, cy + Math.sin(ang) * radius]);
          }
          footprint = closeRing(pts);
        }
        compiledSections.push({
          footprint,
          ridge: [center, center],
          eave,
          peak,
          ...(sec.kind === 'dome' || sec.kind === 'onion' ? { shape: sec.kind } : {}),
          ...(sec.material ? { material: sec.material } : {}),
          ...(sec.color ? { color: sec.color } : {}),
        });
      } else if (sec.kind === 'skillion') {
        let footprint: Ring;
        if (sec.shape.mode === 'polygon') {
          footprint = closeRing(sec.shape.points.map(p => evalPoint(p, rootScope, diagnostics)));
        } else {
          const [x, y] = evalPoint(sec.shape.at, rootScope, diagnostics);
          const w = evalNum(sec.shape.width, rootScope, diagnostics, 4);
          const d = evalNum(sec.shape.depth, rootScope, diagnostics, 4);
          footprint = closeRing([
            [x, y],
            [x + w, y],
            [x + w, y + d],
            [x, y + d],
          ]);
        }
        let ridgePair: [Point, Point];
        if (sec.ridge) {
          ridgePair = [
            evalPoint(sec.ridge[0], rootScope, diagnostics),
            evalPoint(sec.ridge[1], rootScope, diagnostics),
          ];
        } else {
          // direction = degrees clockwise from local +Y pointing DOWNHILL (OSM `roof:direction` convention)
          const dirDeg = sec.direction ? evalNum(sec.direction, rootScope, diagnostics, 0) : 0;
          const rad = (dirDeg * Math.PI) / 180;
          const downX = Math.sin(rad);
          const downY = Math.cos(rad);
          const perpX = downY;
          const perpY = -downX;
          const open = openRing(footprint);
          let minProj = Infinity;
          let minPerp = Infinity;
          let maxPerp = -Infinity;
          for (const p of open) {
            const pr = p[0] * downX + p[1] * downY;
            const pp = p[0] * perpX + p[1] * perpY;
            if (pr < minProj) minProj = pr;
            if (pp < minPerp) minPerp = pp;
            if (pp > maxPerp) maxPerp = pp;
          }
          // High edge sits at `minProj` along downhill axis, spanning `[minPerp, maxPerp]` perpendicular to it
          ridgePair = [
            [downX * minProj + perpX * minPerp, downY * minProj + perpY * minPerp],
            [downX * minProj + perpX * maxPerp, downY * minProj + perpY * maxPerp],
          ];
        }
        compiledSections.push({
          footprint,
          ridge: ridgePair,
          eave,
          peak,
          shape: 'skillion',
          ...(sec.material ? { material: sec.material } : {}),
          ...(sec.color ? { color: sec.color } : {}),
        });
      } else if (sec.kind === 'section') {
        let footprint: Ring;
        if (sec.shape.mode === 'polygon') {
          footprint = closeRing(sec.shape.points.map(p => evalPoint(p, rootScope, diagnostics)));
        } else {
          const [x, y] = evalPoint(sec.shape.at, rootScope, diagnostics);
          const w = evalNum(sec.shape.width, rootScope, diagnostics, 4);
          const d = evalNum(sec.shape.depth, rootScope, diagnostics, 4);
          footprint = closeRing([
            [x, y],
            [x + w, y],
            [x + w, y + d],
            [x, y + d],
          ]);
        }
        const c = centroid(openRing(footprint));
        const r0 = sec.ridge ? evalPoint(sec.ridge[0], rootScope, diagnostics) : c;
        const r1 = sec.ridge ? evalPoint(sec.ridge[1], rootScope, diagnostics) : c;
        compiledSections.push({
          footprint,
          ridge: [r0, r1],
          eave,
          peak,
          ...(sec.material ? { material: sec.material } : {}),
          ...(sec.color ? { color: sec.color } : {}),
        });
      }
    }
    if (compiledSections.length) {
      building.roof = building.roof
        ? { ...building.roof, sections: [...building.roof.sections, ...compiledSections] }
        : { floorId, color: r.color ?? '#4a5360', sections: compiledSections };
    }
  }
  if (projectStmt?.initial) {
    if (projectStmt.initial === 'site' || projectStmt.initial === 'null') {
      base.initialFloorId = null;
    } else if (symbols.floors[projectStmt.initial]) {
      base.initialFloorId = symbols.floors[projectStmt.initial];
    } else {
      diagnostics.push({
        severity: 'warning',
        code: 'W_UNKNOWN_FLOOR',
        message: `Unknown initial floor '${projectStmt.initial}'.`,
        line: projectStmt.line,
        column: projectStmt.column,
      });
    }
  }

  if (diagnostics.some(d => d.severity === 'error')) {
    return { ok: false, diagnostics };
  }

  // Track room & object lookups across floors for ontology & expect resolution
  const bareRoomIds = new Map<string, string | 'ambiguous'>();
  const qualifiedRoomIds = new Map<string, string>();
  const openingLookup = new Map<string, string>();
  const floorStmtById = new Map<string, FloorStmt>();
  for (const fs of floorStmts) {
    if (fs.id) floorStmtById.set(fs.id, fs);
  }

  const resolveSpace = (ref: string, line: number, column: number): string | null => {
    if (qualifiedRoomIds.has(ref)) return qualifiedRoomIds.get(ref)!;
    const bare = bareRoomIds.get(ref);
    if (bare === 'ambiguous') {
      diagnostics.push({
        severity: 'error',
        code: 'E_AMBIGUOUS_ROOM',
        message: `Room '${ref}' exists on multiple floors; qualify it as '<floor>.${ref}'.`,
        line,
        column,
      });
      return null;
    }
    if (bare) return bare;
    if (symbols.objects[ref]) return symbols.objects[ref];
    diagnostics.push({
      severity: 'error',
      code: 'E_UNKNOWN_SPACE',
      message: `Unknown space '${ref}'.`,
      line,
      column,
    });
    return null;
  };

  /** Collect expanded items for a floor, prepending any `extends <baseFloor>` chain with child room overrides. */
  const expandWithInheritance = (floorStmt: FloorStmt): { item: FloorItem; scope: Scope }[] => {
    const chain: FloorStmt[] = [];
    const seen = new Set<string>();
    let cur: FloorStmt | undefined = floorStmt;
    while (cur) {
      if (cur.id) {
        if (seen.has(cur.id)) {
          diagnostics.push({
            severity: 'error',
            code: 'E_CIRCULAR_EXTENDS',
            message: `Circular floor inheritance detected on floor '${cur.id}'.`,
            line: floorStmt.line,
            column: floorStmt.column,
          });
          break;
        }
        seen.add(cur.id);
      }
      chain.unshift(cur);
      if (!cur.extendsFloor) break;
      const baseStmt = floorStmtById.get(cur.extendsFloor);
      if (!baseStmt) {
        diagnostics.push({
          severity: 'error',
          code: 'E_UNKNOWN_FLOOR',
          message: `Floor '${cur.id ?? 'site'}' extends unknown floor '${cur.extendsFloor}'.`,
          line: cur.line,
          column: cur.column,
        });
        break;
      }
      cur = baseStmt;
    }
    if (chain.length === 1) {
      return expandFloorItems(floorStmt.body, new Map(floorScopes.get(floorStmt)), templates, diagnostics);
    }
    const layers = chain.map(stmt =>
      expandFloorItems(stmt.body, new Map(floorScopes.get(stmt)), templates, diagnostics),
    );
    // Track room ids declared in more-specific child layers so child rooms cleanly override inherited rooms
    const overriddenRooms = new Set<string>();
    const mergedReversed: { item: FloorItem; scope: Scope }[][] = [];
    for (let li = layers.length - 1; li >= 0; li--) {
      const isAncestor = li < layers.length - 1;
      const filtered = layers[li].filter(({ item, scope }) => {
        if (isAncestor) {
          // Do not duplicate multi-floor stair/elevator shafts onto inherited floors
          if ((item.kind === 'stair' || item.kind === 'elevator') && (item.serves?.length ?? 0) >= 2) {
            return false;
          }
          if (item.kind === 'room') {
            const rKey = interpolate(item.id, scope);
            if (overriddenRooms.has(rKey)) return false;
          }
        }
        if (item.kind === 'room') {
          overriddenRooms.add(interpolate(item.id, scope));
        }
        return true;
      });
      mergedReversed.push(filtered);
    }
    return mergedReversed.reverse().flat();
  };

  const result = transact(base, draft => {
    for (const floorStmt of floorStmts) {
      const floorKey = floorStmt.id ?? 'site';
      const floorId = floorStmt.id ? symbols.floors[floorStmt.id] : null;
      const floorRecord = floorId ? draft.floors.find(f => f.id === floorId) : undefined;
      const defaultWallHeight = floorRecord?.height ?? defaultFloorHeight;

      const expanded = expandWithInheritance(floorStmt);
      const floorGrid = { x: [...rootGrid.x], y: [...rootGrid.y] };
      const roomMap = new Map<string, ResolvedRoom>();
      const wallIntents: WallIntent[] = [];
      const boundaryIntents: BoundaryIntent[] = [];
      const namedWallSpans = new Map<string, [Point, Point][]>();
      const passages: { stmt: PassageOpeningStmt; scope: Scope }[] = [];
      const openings: { stmt: OpeningStmt; scope: Scope }[] = [];
      const verticals: { stmt: VerticalStmt; scope: Scope }[] = [];
      const objects: { stmt: ObjectStmt; scope: Scope }[] = [];
      const slopes: { stmt: SlopeStmt; scope: Scope }[] = [];
      const holes: { stmt: HoleStmt; rKey: string; ring: Ring }[] = [];
      const perimeters = new Set<string>();
      for (const { item, scope } of expanded) {
        if (item.kind !== 'hole') continue;
        let ring: Ring;
        if (item.shape.mode === 'rect') {
          const [x, y] = evalPoint(item.shape.at, scope, diagnostics);
          const w = evalNum(item.shape.width, scope, diagnostics, 1);
          const d = evalNum(item.shape.depth, scope, diagnostics, 1);
          ring = closeRing([
            [x, y],
            [x + w, y],
            [x + w, y + d],
            [x, y + d],
          ]);
        } else {
          ring = closeRing(item.shape.points.map(p => evalPoint(p, scope, diagnostics)));
        }
        holes.push({ stmt: item, rKey: interpolate(item.room, scope), ring });
      }

      // Pass 1: resolve rooms & collect linear intents
      for (const { item, scope } of expanded) {
        if (item.kind === 'grid') {
          const g = item as GridStmt;
          if (g.x) floorGrid.x = g.x.map(e => evalNum(e, scope, diagnostics, 0));
          if (g.y) floorGrid.y = g.y.map(e => evalNum(e, scope, diagnostics, 0));
          continue;
        }
        if (item.kind === 'passage') {
          passages.push({ stmt: item, scope });
          continue;
        }
        if (item.kind === 'room') {
          const rKey = interpolate(item.id, scope);
          const rName = item.name ? interpolate(item.name, scope) : humanizeId(rKey);
          const rId = `r:${floorKey}:${rKey}`;
          if (roomMap.has(rKey)) {
            diagnostics.push({
              severity: 'error',
              code: 'E_DUPLICATE_ROOM',
              message: `Duplicate room id '${rKey}' on floor '${floorKey}'.`,
              line: item.line,
              column: item.column,
            });
            continue;
          }

          let ring: Ring;
          let autoOpenSide: Side | undefined;

          if (item.placement.mode === 'at') {
            const [x, y] = evalPoint(item.placement.at, scope, diagnostics);
            const w = evalNum(item.placement.width, scope, diagnostics, 4);
            const d = evalNum(item.placement.depth, scope, diagnostics, 4);
            if (w <= 0 || d <= 0) {
              diagnostics.push({
                severity: 'error',
                code: 'E_INVALID_SIZE',
                message: `Room '${rKey}' must have positive width and depth.`,
                line: item.line,
                column: item.column,
              });
              continue;
            }
            ring = closeRing([
              [x, y],
              [x + w, y],
              [x + w, y + d],
              [x, y + d],
            ]);
          } else if (item.placement.mode === 'relative') {
            const refKey = interpolate(item.placement.ref, scope);
            const ref = roomMap.get(refKey);
            if (!ref) {
              diagnostics.push({
                severity: 'error',
                code: 'E_UNKNOWN_ROOM',
                message: `Room '${rKey}' references unknown room '${refKey}'. Define '${refKey}' first.`,
                line: item.line,
                column: item.column,
              });
              continue;
            }
            const w = evalNum(item.placement.width, scope, diagnostics, 4);
            const d = evalNum(item.placement.depth, scope, diagnostics, 4);
            const gap = item.placement.gap ? evalNum(item.placement.gap, scope, diagnostics, 0) : 0;
            const rb = ref.bbox;
            const refW = rb.maxX - rb.minX;
            const refD = rb.maxY - rb.minY;
            let x = rb.minX;
            let y = rb.minY;
            const rel = item.placement.relation;
            if (rel === 'right-of' || rel === 'east-of') {
              x = rb.maxX + gap;
              y =
                item.placement.align === 'start'
                  ? rb.minY
                  : item.placement.align === 'end'
                    ? rb.maxY - d
                    : rb.minY + (refD - d) / 2;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'west';
            } else if (rel === 'left-of' || rel === 'west-of') {
              x = rb.minX - gap - w;
              y =
                item.placement.align === 'start'
                  ? rb.minY
                  : item.placement.align === 'end'
                    ? rb.maxY - d
                    : rb.minY + (refD - d) / 2;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'east';
            } else if (rel === 'above' || rel === 'north-of') {
              y = rb.maxY + gap;
              x =
                item.placement.align === 'start'
                  ? rb.minX
                  : item.placement.align === 'end'
                    ? rb.maxX - w
                    : rb.minX + (refW - w) / 2;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'south';
            } else {
              // below / south-of
              y = rb.minY - gap - d;
              x =
                item.placement.align === 'start'
                  ? rb.minX
                  : item.placement.align === 'end'
                    ? rb.maxX - w
                    : rb.minX + (refW - w) / 2;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'north';
            }
            ring = closeRing([
              [x, y],
              [x + w, y],
              [x + w, y + d],
              [x, y + d],
            ]);
          } else if (item.placement.mode === 'grid') {
            const ix0 = Math.round(evalNum(item.placement.x0, scope, diagnostics, 0));
            const ix1 = Math.round(evalNum(item.placement.x1, scope, diagnostics, 1));
            const iy0 = Math.round(evalNum(item.placement.y0, scope, diagnostics, 0));
            const iy1 = Math.round(evalNum(item.placement.y1, scope, diagnostics, 1));
            const gx0 = floorGrid.x[ix0];
            const gx1 = floorGrid.x[ix1];
            const gy0 = floorGrid.y[iy0];
            const gy1 = floorGrid.y[iy1];
            if (
              gx0 === undefined ||
              gx1 === undefined ||
              gy0 === undefined ||
              gy1 === undefined ||
              gx1 <= gx0 ||
              gy1 <= gy0
            ) {
              diagnostics.push({
                severity: 'error',
                code: 'E_GRID_BOUNDS',
                message: `Room '${rKey}' grid (${ix0}..${ix1}, ${iy0}..${iy1}) is out of bounds for grid x[${floorGrid.x.length}] y[${floorGrid.y.length}].`,
                line: item.line,
                column: item.column,
              });
              continue;
            }
            ring = closeRing([
              [gx0, gy0],
              [gx1, gy0],
              [gx1, gy1],
              [gx0, gy1],
            ]);
          } else if (item.placement.mode === 'span') {
            const resolvedRefs: ResolvedRoom[] = [];
            for (const rawRef of item.placement.refs) {
              const rk = interpolate(rawRef, scope);
              const found = roomMap.get(rk);
              if (!found) {
                diagnostics.push({
                  severity: 'error',
                  code: 'E_UNKNOWN_ROOM',
                  message: `Room '${rKey}' span references unknown room '${rk}'.`,
                  line: item.line,
                  column: item.column,
                });
              } else {
                resolvedRefs.push(found);
              }
            }
            if (!resolvedRefs.length) continue;
            const uMinX = Math.min(...resolvedRefs.map(r => r.bbox.minX));
            const uMaxX = Math.max(...resolvedRefs.map(r => r.bbox.maxX));
            const uMinY = Math.min(...resolvedRefs.map(r => r.bbox.minY));
            const uMaxY = Math.max(...resolvedRefs.map(r => r.bbox.maxY));
            const ext = evalNum(item.placement.extent, scope, diagnostics, 3);
            const gap = item.placement.gap ? evalNum(item.placement.gap, scope, diagnostics, 0) : 0;
            const rel = item.placement.relation;
            let x0 = uMinX,
              x1 = uMaxX,
              y0 = uMinY,
              y1 = uMaxY;
            if (rel === 'above' || rel === 'north-of') {
              y0 = uMaxY + gap;
              y1 = y0 + ext;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'south';
            } else if (rel === 'below' || rel === 'south-of') {
              y1 = uMinY - gap;
              y0 = y1 - ext;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'north';
            } else if (rel === 'right-of' || rel === 'east-of') {
              x0 = uMaxX + gap;
              x1 = x0 + ext;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'west';
            } else {
              x1 = uMinX - gap;
              x0 = x1 - ext;
              if (gap === 0 && item.separatedBy === 'boundary') autoOpenSide = 'east';
            }
            ring = closeRing([
              [x0, y0],
              [x1, y0],
              [x1, y1],
              [x0, y1],
            ]);
          } else if (item.placement.mode === 'enclose') {
            const pt = evalPoint(item.placement.point, scope, diagnostics);
            ring = closeRing([
              [pt[0] - 0.5, pt[1] - 0.5],
              [pt[0] + 0.5, pt[1] - 0.5],
              [pt[0] + 0.5, pt[1] + 0.5],
              [pt[0] - 0.5, pt[1] + 0.5],
            ]);
          } else {
            const pts = item.placement.points.map(p => evalPoint(p, scope, diagnostics));
            ring = closeRing(pts);
          }

          const bbox = roomBBox(ring);
          const sides: Record<Side, [Point, Point]> = {
            south: [
              [bbox.minX, bbox.minY],
              [bbox.maxX, bbox.minY],
            ],
            east: [
              [bbox.maxX, bbox.minY],
              [bbox.maxX, bbox.maxY],
            ],
            north: [
              [bbox.minX, bbox.maxY],
              [bbox.maxX, bbox.maxY],
            ],
            west: [
              [bbox.minX, bbox.minY],
              [bbox.minX, bbox.maxY],
            ],
          };
          const openSides = new Set<Side>(item.openSides);
          if (autoOpenSide) openSides.add(autoOpenSide);

          const resolved: ResolvedRoom = {
            scope,
            stmt: item,
            id: rId,
            key: rKey,
            name: rName,
            bbox,
            ring,
            interiorPoint: interiorSample(ring),
            sides,
            openSides,
          };
          roomMap.set(rKey, resolved);
          symbols.rooms[`${floorKey}.${rKey}`] = rId;
          qualifiedRoomIds.set(`${floorKey}.${rKey}`, rId);
          bareRoomIds.set(rKey, bareRoomIds.has(rKey) ? 'ambiguous' : rId);

          if (!item.independent && item.placement.mode !== 'enclose') {
            const thickness = item.wallThickness
              ? evalNum(item.wallThickness, scope, diagnostics, defaultWallThickness)
              : defaultWallThickness;
            const wallHeight = item.wallHeight
              ? evalNum(item.wallHeight, scope, diagnostics, defaultWallHeight)
              : defaultWallHeight;

            if (item.placement.mode === 'polygon') {
              const pts = openRing(ring);
              for (let i = 0; i < pts.length; i++) {
                const a = pts[i];
                const b = pts[(i + 1) % pts.length];
                if (item.separatedBy === 'boundary') {
                  boundaryIntents.push({ a, b });
                } else {
                  wallIntents.push({ a, b, kind: 'wall', thickness, height: wallHeight });
                }
              }
            } else {
              for (const side of ['south', 'east', 'north', 'west'] as Side[]) {
                const [a, b] = sides[side];
                if (openSides.has(side)) {
                  boundaryIntents.push({ a, b });
                } else {
                  wallIntents.push({ a, b, kind: 'wall', thickness, height: wallHeight });
                }
              }
            }
          }
        } else if (item.kind === 'wall' || item.kind === 'fence' || item.kind === 'boundary') {
          const pts: Point[] = [];
          for (const step of item.steps) {
            if (step.kind === 'point') {
              pts.push(evalPoint(step.pt, scope, diagnostics));
            } else {
              const to = evalPoint(step.to, scope, diagnostics);
              const prev = pts[pts.length - 1];
              if (!prev) {
                pts.push(to);
              } else {
                const r = evalNum(step.radius, scope, diagnostics, distance(prev, to) / 2);
                const segs = step.segments ? evalNum(step.segments, scope, diagnostics) : undefined;
                pts.push(...tessellateArc(prev, to, r, step.cw, step.major, segs));
              }
            }
          }
          const spans: [Point, Point][] = [];
          for (let i = 0; i < pts.length - 1; i++) spans.push([pts[i], pts[i + 1]]);
          if (item.closed && pts.length > 2) spans.push([pts[pts.length - 1], pts[0]]);

          const wKey = item.id ? interpolate(item.id, scope) : undefined;
          if (wKey) namedWallSpans.set(wKey, spans);

          if (item.kind === 'boundary') {
            for (const [a, b] of spans) boundaryIntents.push({ a, b, wallId: wKey });
          } else {
            const thickness = item.thickness
              ? evalNum(item.thickness, scope, diagnostics, item.kind === 'fence' ? 0.1 : defaultWallThickness)
              : item.kind === 'fence'
                ? 0.1
                : defaultWallThickness;
            const height = item.height
              ? evalNum(item.height, scope, diagnostics, item.kind === 'fence' ? 1.8 : defaultWallHeight)
              : item.kind === 'fence'
                ? 1.8
                : defaultWallHeight;
            const material =
              item.material && MATERIALS.has(item.material) ? (item.material as MaterialKind) : undefined;
            if (item.around && wKey) {
              const key = interpolate(item.around, scope);
              const room = roomMap.get(key);
              if (!room?.stmt.independent || room.stmt.placement.mode === 'enclose') {
                diagnostics.push({
                  severity: 'error',
                  code: 'E_PERIMETER_ROOM',
                  message: `Wall '${wKey}' requires a preceding independent room '${key}' with an explicit outline.`,
                  line: item.line,
                  column: item.column,
                });
                continue;
              }
              const rings = [room.ring, ...holes.filter(h => h.rKey === key).map(h => h.ring)];
              perimeters.add(wKey);
              for (const [ri, ring] of rings.entries()) {
                const corners = openRing(ring);
                for (const [i, a] of corners.entries()) {
                  const b = corners[(i + 1) % corners.length];
                  const wallId = ri === 0 ? `${wKey}_e${i}` : `${wKey}_h${ri - 1}_${i}`;
                  namedWallSpans.set(wallId, [[a, b]]);
                  if (ri === 0) spans.push([a, b]);
                  wallIntents.push({ a, b, kind: 'wall', thickness, height, material, color: item.color, wallId });
                }
              }
              continue;
            }
            for (const [a, b] of spans) {
              wallIntents.push({ a, b, kind: item.kind, thickness, height, material, color: item.color, wallId: wKey });
            }
          }
        } else if (item.kind === 'door' || item.kind === 'window' || item.kind === 'gate') {
          openings.push({ stmt: item, scope });
        } else if (item.kind === 'stair' || item.kind === 'elevator') {
          verticals.push({ stmt: item, scope });
        } else if (item.kind === 'object') {
          objects.push({ stmt: item, scope });
        } else if (item.kind === 'slope') {
          slopes.push({ stmt: item, scope });
        }
      }

      // Resolve declarative `opening between A and B` passages into virtual boundaries before wall subtraction
      for (const { stmt, scope } of passages) {
        const aKey = interpolate(stmt.a, scope);
        const bKey = interpolate(stmt.b, scope);
        const ra = roomMap.get(aKey);
        const rb = roomMap.get(bKey);
        if (!ra || !rb) {
          diagnostics.push({
            severity: 'error',
            code: 'E_UNKNOWN_ROOM',
            message: `opening between '${aKey}' and '${bKey}' references an unknown room.`,
            line: stmt.line,
            column: stmt.column,
          });
          continue;
        }
        const shared = sharedRoomEdge(ra, rb);
        if (!shared) {
          diagnostics.push({
            severity: 'error',
            code: 'E_NO_SHARED_WALL',
            message: `Rooms '${aKey}' and '${bKey}' do not share a collinear edge for an opening.`,
            line: stmt.line,
            column: stmt.column,
          });
          continue;
        }
        const [s0, s1] = shared;
        const segLen = distance(s0, s1);
        if (!stmt.width) {
          boundaryIntents.push({ a: s0, b: s1 });
        } else {
          const w = Math.min(segLen, evalNum(stmt.width, scope, diagnostics, segLen));
          let center = segLen / 2;
          if (stmt.offset) {
            const ev = evalExpr(stmt.offset, scope, diagnostics);
            if (ev && typeof ev.value === 'number') {
              center = ev.unit === '%' ? (ev.value / 100) * segLen : ev.value;
            }
          }
          const lo = Math.max(0, center - w / 2);
          const hi = Math.min(segLen, center + w / 2);
          const ux = (s1[0] - s0[0]) / segLen;
          const uy = (s1[1] - s0[1]) / segLen;
          boundaryIntents.push({
            a: [s0[0] + ux * lo, s0[1] + uy * lo],
            b: [s0[0] + ux * hi, s0[1] + uy * hi],
          });
        }
      }

      // Pass 2: emit walls (with boundary subtractions) and virtual boundaries, then normalize.
      // Direct junction-map insertion avoids O(B^2) per-wall scans; normalizeBoundaries welds & splits once.
      const floorJuncByKey = new Map<string, string>();
      const floorEdgeSet = new Set<string>();
      let juncSeq = 0;
      let wallSeq = 0;
      const ensureFloorJunc = (pt: Point): string => {
        const key = `${Math.round(pt[0] * 1000)},${Math.round(pt[1] * 1000)}`;
        let jid = floorJuncByKey.get(key);
        if (!jid) {
          jid = `j:${floorKey}:${++juncSeq}`;
          draft.junctions.push({ id: jid, floorId, position: pt });
          floorJuncByKey.set(key, jid);
        }
        return jid;
      };
      for (const w of wallIntents) {
        const pieces = w.kind === 'wall' ? subtractBoundaries(w, boundaryIntents) : [[w.a, w.b] as [Point, Point]];
        for (const [a, b] of pieces) {
          if (distance(a, b) < 0.015) continue;
          const startId = ensureFloorJunc(a);
          const endId = ensureFloorJunc(b);
          if (startId === endId) continue;
          const edgeKey = startId < endId ? `${w.kind}:${startId}:${endId}` : `${w.kind}:${endId}:${startId}`;
          if (floorEdgeSet.has(edgeKey)) continue;
          floorEdgeSet.add(edgeKey);
          const barrier = {
            id: `w:${floorKey}:${++wallSeq}`,
            floorId,
            startId,
            endId,
            kind: w.kind,
            name: w.wallId ? humanizeId(w.wallId) : w.kind === 'wall' ? 'Wall' : 'Site fence',
            thickness: w.thickness,
            height: w.height,
            ...(w.material ? { material: w.material } : {}),
            ...(w.color ? { color: w.color } : {}),
          };
          draft.barriers.push(barrier);
          if (w.wallId) symbols.walls[`${floorKey}.${w.wallId}`] = barrier.id;
        }
      }
      for (const b of boundaryIntents) {
        if (distance(b.a, b.b) < 0.015) continue;
        addVirtualBoundary(draft, floorId, b.a, b.b);
      }

      normalizeBoundaries(draft, floorId);

      // Pass 3: bind rooms to normalized boundary regions (or independent outlines)
      for (const room of roomMap.values()) {
        const kindStr = room.stmt.objectKind ?? 'room';
        const kind: ObjectKind =
          OBJECT_KIND_SET.has(kindStr) && isArea(kindStr as ObjectKind) ? (kindStr as ObjectKind) : 'room';
        if (room.stmt.objectKind && kind !== room.stmt.objectKind) {
          diagnostics.push({
            severity: 'warning',
            code: 'W_INVALID_ROOM_KIND',
            message: `'${room.stmt.objectKind}' is not an area kind; defaulting to 'room'.`,
            line: room.stmt.line,
            column: room.stmt.column,
          });
        }
        const obj = createObject(kind, room.interiorPoint, floorId, room.name);
        obj.id = room.id;

        const material = room.stmt.material && interpolate(room.stmt.material, room.scope).toLowerCase();
        if (material && MATERIALS.has(material)) obj.material = material as MaterialKind;
        if (room.stmt.color) obj.color = interpolate(room.stmt.color, room.scope);
        if (room.stmt.category) obj.category = room.stmt.category;
        if (room.stmt.ceilingHeight) {
          obj.ceilingHeight = evalNum(room.stmt.ceilingHeight, room.scope, diagnostics, defaultWallHeight);
        }
        if (room.stmt.spans?.length) {
          obj.metadata = {
            ...obj.metadata,
            spans: room.stmt.spans.map(k => symbols.floors[interpolate(k, room.scope)] ?? interpolate(k, room.scope)),
          };
        }
        if (room.stmt.ambience && AMBIENCE_SET.has(room.stmt.ambience.preset)) {
          obj.ambience = {
            preset: room.stmt.ambience.preset as AmbiencePreset,
            ...(room.stmt.ambience.level
              ? { level: evalNum(room.stmt.ambience.level, room.scope, diagnostics, 1) }
              : {}),
          };
        }

        if (room.stmt.independent) {
          obj.geometry = { mode: 'independent' };
          obj.rings = [room.ring];
          obj.position = room.interiorPoint;
          obj.width = room.bbox.maxX - room.bbox.minX;
          obj.depth = room.bbox.maxY - room.bbox.minY;
          draft.objects.push(obj);
        } else {
          const region = boundaryRegionAt(draft, floorId, room.interiorPoint);
          if (region) {
            bindSpaceToRegion(draft, obj, region);
            draft.objects.push(obj);
          } else {
            diagnostics.push({
              severity: 'warning',
              code: 'W_ROOM_UNENCLOSED',
              message: `Room '${room.key}' could not bind to a closed boundary loop; kept as an independent outline.`,
              line: room.stmt.line,
              column: room.stmt.column,
            });
            obj.geometry = { mode: 'independent' };
            obj.rings = [room.ring];
            obj.position = room.interiorPoint;
            obj.width = room.bbox.maxX - room.bbox.minX;
            obj.depth = room.bbox.maxY - room.bbox.minY;
            draft.objects.push(obj);
          }
        }
      }

      // Apply holes & slopes on rooms
      for (const { stmt, ring, rKey } of holes) {
        const room = roomMap.get(rKey);
        const target = room ? draft.objects.find(o => o.id === room.id) : undefined;
        if (!target) {
          diagnostics.push({
            severity: 'error',
            code: 'E_UNKNOWN_ROOM',
            message: `Hole references unknown room '${rKey}'.`,
            line: stmt.line,
            column: stmt.column,
          });
          continue;
        }
        if (target.geometry?.mode === 'boundaries') {
          addBoundaryHole(draft, target, ring);
        } else {
          target.rings = [...(target.rings ?? []), ring];
        }
      }

      for (const { stmt, scope } of slopes) {
        const rKey = interpolate(stmt.room, scope);
        const room = roomMap.get(rKey);
        const target = room ? draft.objects.find(o => o.id === room.id) : undefined;
        if (!target) {
          diagnostics.push({
            severity: 'error',
            code: 'E_UNKNOWN_ROOM',
            message: `Slope references unknown room '${rKey}'.`,
            line: stmt.line,
            column: stmt.column,
          });
          continue;
        }
        target.slope = {
          axis: [evalPoint(stmt.from, scope, diagnostics), evalPoint(stmt.to, scope, diagnostics)],
          high: evalNum(stmt.high, scope, diagnostics, 0),
          low: evalNum(stmt.low, scope, diagnostics, 0),
        };
      }

      // Pass 4: attach doors, windows, gates to normalized barriers (single openings first, then bay arrays)
      const floorBarriers = draft.barriers.filter(b => b.floorId === floorId);
      const floorBarrierGeom = floorBarriers.map(barrier => {
        const [ba, bb] = barrierEnds(draft, barrier);
        const blen = distance(ba, bb);
        return {
          barrier,
          ba,
          bb,
          blen,
          midPt: [(ba[0] + bb[0]) / 2, (ba[1] + bb[1]) / 2] as Point,
          bdx: blen > EPS ? (bb[0] - ba[0]) / blen : 1,
          bdy: blen > EPS ? (bb[1] - ba[1]) / blen : 0,
        };
      });
      const openingsByBarrier = new Map<string, { offset: number; width: number }[]>();
      const recordOpening = (barrierId: string, offset: number, width: number) => {
        let list = openingsByBarrier.get(barrierId);
        if (!list) {
          list = [];
          openingsByBarrier.set(barrierId, list);
        }
        list.push({ offset, width });
      };
      let openingIdx = 0;
      // Keep the same per-edge bay numbering and door clearances as explicit window rows.
      const orderedOpenings = openings.filter(x => !x.stmt.bay);
      for (const opening of openings) {
        const { stmt, scope } = opening;
        if (!stmt.bay) continue;
        const wall = 'wall' in stmt.host ? interpolate(stmt.host.wall, scope) : undefined;
        if (wall && perimeters.has(wall)) {
          const min = evalNum(stmt.minEdge, scope, diagnostics, 0);
          for (const [i, [a, b]] of namedWallSpans.get(wall)!.entries()) {
            if (distance(a, b) >= min)
              orderedOpenings.push({ stmt: { ...stmt, host: { wall: `${wall}_e${i}` }, minEdge: undefined }, scope });
          }
        } else orderedOpenings.push(opening);
      }
      for (const { stmt, scope } of orderedOpenings) {
        openingIdx++;
        let hostSpans: [Point, Point][] = [];
        let hostRoom: ResolvedRoom | undefined;

        if ('room' in stmt.host) {
          const rKey = interpolate(stmt.host.room, scope);
          hostRoom = roomMap.get(rKey);
          if (!hostRoom) {
            diagnostics.push({
              severity: 'error',
              code: 'E_UNKNOWN_ROOM',
              message: `${stmt.kind} references unknown room '${rKey}'.`,
              line: stmt.line,
              column: stmt.column,
            });
            continue;
          }
          hostSpans = [hostRoom.sides[stmt.host.side]];
        } else if ('between' in stmt.host) {
          const aKey = interpolate(stmt.host.between[0], scope);
          const bKey = interpolate(stmt.host.between[1], scope);
          const ra = roomMap.get(aKey);
          const rb = roomMap.get(bKey);
          if (!ra || !rb) {
            diagnostics.push({
              severity: 'error',
              code: 'E_UNKNOWN_ROOM',
              message: `${stmt.kind} between '${aKey}' and '${bKey}' references an unknown room.`,
              line: stmt.line,
              column: stmt.column,
            });
            continue;
          }
          const shared = sharedRoomEdge(ra, rb);
          if (!shared) {
            diagnostics.push({
              severity: 'error',
              code: 'E_NO_SHARED_WALL',
              message: `Rooms '${aKey}' and '${bKey}' do not share a wall for ${stmt.kind}.`,
              line: stmt.line,
              column: stmt.column,
            });
            continue;
          }
          hostRoom = ra;
          hostSpans = [shared];
        } else {
          const wKey = interpolate(stmt.host.wall, scope);
          const spans = namedWallSpans.get(wKey);
          if (!spans?.length) {
            diagnostics.push({
              severity: 'error',
              code: 'E_UNKNOWN_WALL',
              message: `${stmt.kind} references unknown wall '${wKey}'.`,
              line: stmt.line,
              column: stmt.column,
            });
            continue;
          }
          if (stmt.minEdge) {
            const min = evalNum(stmt.minEdge, scope, diagnostics, 0);
            hostSpans = spans.filter(([a, b]) => distance(a, b) >= min);
            if (!hostSpans.length) continue;
          } else hostSpans = spans;
        }

        // Architectural bay-spaced window array: evenly fills every normalized wall piece along hostSpans
        if (stmt.bay && stmt.kind === 'window') {
          const bay = Math.max(0.5, evalNum(stmt.bay, scope, diagnostics, 3.0));
          const width = stmt.width ? evalNum(stmt.width, scope, diagnostics, 1.4) : 1.4;
          const margin = stmt.margin ? evalNum(stmt.margin, scope, diagnostics, 0.55) : 0.55;
          const height = stmt.height ? evalNum(stmt.height, scope, diagnostics, 1.8) : undefined;
          const sill = stmt.sill !== undefined ? evalNum(stmt.sill, scope, diagnostics, 0.9) : undefined;
          const baseName = stmt.name ? interpolate(stmt.name, scope) : stmt.id ? interpolate(stmt.id, scope) : 'Window';
          const baseKey = `win_bay_${openingIdx}`;
          let bayNum = 0;
          for (const { barrier, ba, bb, blen, midPt, bdx, bdy } of floorBarrierGeom) {
            if (blen < width + 2 * margin) continue;
            const onSpan = hostSpans.some(([sa, sb]) => {
              const slen = distance(sa, sb);
              if (slen < EPS) return false;
              const proj = segmentProjection(midPt, sa, sb);
              if (proj.distance > 0.12 || proj.t < -0.02 || proj.t > 1.02) return false;
              const parallel = Math.abs((bdx * (sb[0] - sa[0]) + bdy * (sb[1] - sa[1])) / slen);
              return parallel > 0.98;
            });
            if (!onSpan) continue;
            const usable = blen - 2 * margin;
            const count = Math.max(1, Math.floor(usable / bay));
            const step = usable / count;
            const existingOnBarrier = openingsByBarrier.get(barrier.id);
            for (let k = 0; k < count; k++) {
              const off = margin + (k + 0.5) * step;
              if (
                existingOnBarrier?.some(
                  existing => Math.abs(existing.offset - off) < (existing.width + width) / 2 + 0.35,
                )
              )
                continue;
              bayNum++;
              const t = off / blen;
              const pt: Point = [ba[0] + (bb[0] - ba[0]) * t, ba[1] + (bb[1] - ba[1]) * t];
              const key = `${baseKey}_${bayNum}`;
              const oId = `o:${floorKey}:${key}`;
              const obj = createObject('window', pt, floorId, baseName);
              obj.id = oId;
              obj.barrierId = barrier.id;
              obj.offset = off;
              obj.width = width;
              if (height !== undefined) obj.height = height;
              if (sill !== undefined) obj.metadata = { ...obj.metadata, sill };
              if (stmt.color) obj.color = stmt.color;
              draft.objects.push(obj);
              recordOpening(barrier.id, off, width);
              symbols.objects[`${floorKey}.${key}`] = oId;
            }
          }
          continue;
        }

        const totalLen = hostSpans.reduce((s, [a, b]) => s + distance(a, b), 0);
        const offEval = evalExpr(stmt.offset, scope, diagnostics);
        if (!offEval || typeof offEval.value !== 'number') continue;
        const targetDist = offEval.unit === '%' ? (offEval.value / 100) * totalLen : offEval.value;

        // Walk hostSpans to find world point P and span direction
        let acc = 0;
        let worldPt: Point = hostSpans[0][0];
        let spanDir: Point = [1, 0];
        for (let si = 0; si < hostSpans.length; si++) {
          const [a, b] = hostSpans[si];
          const segLen = distance(a, b);
          if (targetDist <= acc + segLen + EPS || si === hostSpans.length - 1) {
            const localT = segLen > EPS ? Math.max(0, Math.min(1, (targetDist - acc) / segLen)) : 0.5;
            worldPt = [a[0] + (b[0] - a[0]) * localT, a[1] + (b[1] - a[1]) * localT];
            spanDir = segLen > EPS ? [(b[0] - a[0]) / segLen, (b[1] - a[1]) / segLen] : [1, 0];
            break;
          }
          acc += segLen;
        }

        // Find the normalized barrier matching worldPt (prefer collinear barriers)
        let best: { barrier: (typeof floorBarriers)[number]; offset: number; score: number } | null = null;
        for (const barrier of floorBarriers) {
          const [ba, bb] = barrierEnds(draft, barrier);
          const blen = distance(ba, bb);
          if (blen < EPS) continue;
          const proj = segmentProjection(worldPt, ba, bb);
          if (proj.distance > 0.08 || proj.t < -0.02 || proj.t > 1.02) continue;
          const bdx = (bb[0] - ba[0]) / blen;
          const bdy = (bb[1] - ba[1]) / blen;
          const parallel = Math.abs(bdx * spanDir[0] + bdy * spanDir[1]);
          const score = proj.distance - parallel * 0.05;
          if (!best || score < best.score) {
            best = { barrier, offset: Math.max(0, Math.min(blen, proj.t * blen)), score };
          }
        }

        if (!best) {
          diagnostics.push({
            severity: 'error',
            code: 'E_NO_HOST_WALL',
            message: `No physical wall found for ${stmt.kind} at (${worldPt[0].toFixed(2)}, ${worldPt[1].toFixed(2)}).`,
            line: stmt.line,
            column: stmt.column,
          });
          continue;
        }

        const [ba, bb] = barrierEnds(draft, best.barrier);
        const blen = distance(ba, bb);
        const defaultW = stmt.kind === 'door' ? 0.9 : stmt.kind === 'window' ? 1.4 : 2.0;
        const width = stmt.width ? evalNum(stmt.width, scope, diagnostics, defaultW) : defaultW;
        if (width >= blen - 0.02) {
          diagnostics.push({
            severity: 'error',
            code: 'E_OPENING_TOO_WIDE',
            message: `${stmt.kind} width (${width.toFixed(2)} m) exceeds host wall segment length (${blen.toFixed(2)} m).`,
            line: stmt.line,
            column: stmt.column,
          });
          continue;
        }

        // Clamp slightly inside the barrier segment so 0% / 100% don't spill off the corner
        const clampedOffset = Math.max(width / 2 + 0.015, Math.min(blen - width / 2 - 0.015, best.offset));
        const key = stmt.id ? interpolate(stmt.id, scope) : `${stmt.kind}_${openingIdx}`;
        const oId = `o:${floorKey}:${key}`;
        const obj = createObject(
          stmt.kind,
          worldPt,
          floorId,
          stmt.name ? interpolate(stmt.name, scope) : humanizeId(key),
        );
        obj.id = oId;
        obj.barrierId = best.barrier.id;
        obj.offset = clampedOffset;
        obj.width = width;
        recordOpening(best.barrier.id, clampedOffset, width);
        if (stmt.height) obj.height = evalNum(stmt.height, scope, diagnostics, obj.height);
        if (stmt.sill !== undefined) {
          obj.metadata = { ...obj.metadata, sill: evalNum(stmt.sill, scope, diagnostics, 0.9) };
        }
        if (stmt.color) obj.color = stmt.color;
        if (stmt.kind === 'door') {
          if (stmt.doorType) obj.doorType = stmt.doorType;
          if (stmt.doorHinge) obj.doorHinge = stmt.doorHinge;
          if (stmt.wheelchair) obj.metadata = { ...obj.metadata, wheelchair: stmt.wheelchair };
          if (stmt.access) obj.metadata = { ...obj.metadata, access: stmt.access };
          if (stmt.doorSwing !== undefined) {
            if (typeof stmt.doorSwing === 'object' && 'into' in stmt.doorSwing) {
              const targetKey = interpolate(stmt.doorSwing.into, scope);
              const targetRoom = roomMap.get(targetKey);
              if (!targetRoom) {
                diagnostics.push({
                  severity: 'error',
                  code: 'E_UNKNOWN_ROOM',
                  message: `Door swing references unknown room '${targetKey}'.`,
                  line: stmt.line,
                  column: stmt.column,
                });
              } else {
                const bdx = bb[0] - ba[0];
                const bdy = bb[1] - ba[1];
                const cross =
                  bdx * (targetRoom.interiorPoint[1] - worldPt[1]) - bdy * (targetRoom.interiorPoint[0] - worldPt[0]);
                obj.doorSwing = cross >= 0 ? 1 : -1;
              }
            } else if (stmt.doorSwing === 1 || stmt.doorSwing === -1) {
              obj.doorSwing = stmt.doorSwing;
            } else if (stmt.doorSwing === 'left') {
              obj.doorSwing = 1;
            } else if (stmt.doorSwing === 'right') {
              obj.doorSwing = -1;
            } else if (hostRoom) {
              // Determine which side (+1 = left, -1 = right) of the directed barrier faces the hostRoom interior
              const bdx = bb[0] - ba[0];
              const bdy = bb[1] - ba[1];
              const toRoomX = hostRoom.interiorPoint[0] - worldPt[0];
              const toRoomY = hostRoom.interiorPoint[1] - worldPt[1];
              const cross = bdx * toRoomY - bdy * toRoomX;
              const inward: 1 | -1 = cross >= 0 ? 1 : -1;
              obj.doorSwing = stmt.doorSwing === 'in' ? inward : inward === 1 ? -1 : 1;
            } else {
              obj.doorSwing = stmt.doorSwing === 'in' ? 1 : -1;
            }
          }
        }
        draft.objects.push(obj);
        symbols.objects[`${floorKey}.${key}`] = oId;
        openingLookup.set(key, oId);
        openingLookup.set(`${floorKey}.${key}`, oId);
      }

      // Pass 5: vertical transport (stairs / elevators)
      let vertIdx = 0;
      for (const { stmt, scope } of verticals) {
        vertIdx++;
        const key = stmt.id ? interpolate(stmt.id, scope) : `${stmt.kind}_${vertIdx}`;
        const oId = `o:${floorKey}:${key}`;
        const kind: ObjectKind = stmt.kind === 'stair' ? 'stairs' : 'elevator';
        const probeObj = createObject(
          kind,
          [0, 0],
          floorId,
          stmt.name ? interpolate(stmt.name, scope) : humanizeId(key),
        );
        const width = stmt.width ? evalNum(stmt.width, scope, diagnostics, probeObj.width) : probeObj.width;
        const depth = stmt.depth ? evalNum(stmt.depth, scope, diagnostics, probeObj.depth) : probeObj.depth;
        const explicitRot = stmt.rotation ? evalNum(stmt.rotation, scope, diagnostics, 0) : undefined;
        let pos: Point;
        let rot = explicitRot ?? 0;
        if (stmt.anchor) {
          const resolved = resolveRoomAnchor(
            stmt.anchor,
            roomMap,
            width,
            depth,
            explicitRot,
            scope,
            diagnostics,
            stmt.line,
            stmt.column,
          );
          if (!resolved) continue;
          pos = resolved.position;
          rot = resolved.rotation;
        } else if (stmt.at) {
          pos = evalPoint(stmt.at, scope, diagnostics);
        } else {
          continue;
        }
        const obj = createObject(kind, pos, floorId, stmt.name ? interpolate(stmt.name, scope) : humanizeId(key));
        obj.id = oId;
        obj.width = width;
        obj.depth = depth;
        obj.rotation = rot;
        if (stmt.kind === 'stair') {
          if (stmt.stairModel && STAIR_MODELS.has(stmt.stairModel)) {
            obj.stairModel = stmt.stairModel as SiteObject['stairModel'];
          }
          if (stmt.travel) obj.travel = stmt.travel;
          if (stmt.wellGroup) obj.wellGroup = interpolate(stmt.wellGroup, scope);
        } else if (stmt.doorSides?.length) {
          const valid = stmt.doorSides.filter(d => DOOR_SIDES.has(d)) as NonNullable<SiteObject['doorSides']>;
          if (valid.length) obj.doorSides = valid;
        }
        if (stmt.serves?.length) {
          const served: string[] = [];
          for (const fk of stmt.serves) {
            const fKey = interpolate(fk, scope);
            const fid = symbols.floors[fKey];
            if (!fid) {
              diagnostics.push({
                severity: 'error',
                code: 'E_UNKNOWN_FLOOR',
                message: `${stmt.kind} '${key}' references unknown served floor '${fKey}'.`,
                line: stmt.line,
                column: stmt.column,
              });
            } else if (!served.includes(fid)) {
              served.push(fid);
            }
          }
          if (served.length) obj.servedFloorIds = served;
        }
        draft.objects.push(obj);
        symbols.objects[`${floorKey}.${key}`] = oId;
      }

      // Pass 6: generic objects (devices, furniture, lighting, poi, etc.)
      let objIdx = 0;
      for (const { stmt, scope } of objects) {
        objIdx++;
        if (!OBJECT_KIND_SET.has(stmt.objectKind)) {
          diagnostics.push({
            severity: 'error',
            code: 'E_UNKNOWN_OBJECT_KIND',
            message: `Unknown object kind '${stmt.objectKind}'.`,
            line: stmt.line,
            column: stmt.column,
          });
          continue;
        }
        const kind = stmt.objectKind as ObjectKind;
        const key = stmt.id ? interpolate(stmt.id, scope) : `${stmt.model ?? kind}_${objIdx}`;
        const oId = `o:${floorKey}:${key}`;
        const probeObj = createObject(
          kind,
          [0, 0],
          floorId,
          stmt.name ? interpolate(stmt.name, scope) : humanizeId(key),
        );
        const modelDims = stmt.model ? MODEL_DEFAULT_SIZE[stmt.model] : undefined;
        const width = stmt.width
          ? evalNum(stmt.width, scope, diagnostics, modelDims?.[0] ?? probeObj.width)
          : (modelDims?.[0] ?? probeObj.width);
        const depth = stmt.depth
          ? evalNum(stmt.depth, scope, diagnostics, modelDims?.[1] ?? probeObj.depth)
          : (modelDims?.[1] ?? probeObj.depth);
        const explicitRot = stmt.rotation ? evalNum(stmt.rotation, scope, diagnostics, 0) : undefined;
        let pos: Point;
        let rot = explicitRot ?? 0;
        if (stmt.anchor) {
          const resolved = resolveRoomAnchor(
            stmt.anchor,
            roomMap,
            width,
            depth,
            explicitRot,
            scope,
            diagnostics,
            stmt.line,
            stmt.column,
          );
          if (!resolved) continue;
          pos = resolved.position;
          rot = resolved.rotation;
        } else if (stmt.at) {
          pos = evalPoint(stmt.at, scope, diagnostics);
        } else {
          continue;
        }
        const obj = createObject(kind, pos, floorId, stmt.name ? interpolate(stmt.name, scope) : humanizeId(key));
        obj.id = oId;
        obj.width = width;
        obj.depth = depth;
        obj.rotation = rot;
        if (stmt.height) obj.height = evalNum(stmt.height, scope, diagnostics, obj.height);
        else if (modelDims) obj.height = modelDims[2];
        if (stmt.baseHeight !== undefined && kind === 'fixture') {
          obj.baseHeight = evalNum(stmt.baseHeight, scope, diagnostics, 0);
        }
        if (stmt.model && MODELS.has(stmt.model)) obj.model = stmt.model as ModelKind;
        if (stmt.material && MATERIALS.has(stmt.material)) obj.material = stmt.material as MaterialKind;
        if (stmt.color) obj.color = stmt.color;
        if (stmt.category) obj.category = stmt.category;
        if (stmt.symbol && SYMBOLS.has(stmt.symbol)) obj.symbol = stmt.symbol as SiteObject['symbol'];
        if (stmt.range && kind === 'camera') obj.coverageRange = evalNum(stmt.range, scope, diagnostics, 12);
        if (stmt.fov && kind === 'camera') obj.coverageAngle = evalNum(stmt.fov, scope, diagnostics, 70);
        if (kind === 'light') {
          obj.light = {
            kelvin: stmt.kelvin ? evalNum(stmt.kelvin, scope, diagnostics, 4000) : 4000,
            intensity: stmt.intensity ? evalNum(stmt.intensity, scope, diagnostics, 45) : 45,
            range: stmt.range ? evalNum(stmt.range, scope, diagnostics, 12) : 12,
            ...(stmt.mountHeight !== undefined
              ? { mountHeight: evalNum(stmt.mountHeight, scope, diagnostics, 2.8) }
              : {}),
          };
        }
        if (isArea(kind)) {
          obj.geometry = { mode: 'independent' };
          obj.rings = [rectangle(pos, obj.width, obj.depth, obj.rotation)];
        }
        draft.objects.push(obj);
        symbols.objects[`${floorKey}.${key}`] = oId;
      }
    }

    // Pass 7: infer portals from doors and virtual boundaries, then apply explicit zones & portals
    refreshPortals(draft);

    for (const z of zoneStmts) {
      const spaceIds: string[] = [];
      for (const s of z.spaces) {
        const sid = resolveSpace(s, z.line, z.column);
        if (sid && !spaceIds.includes(sid)) spaceIds.push(sid);
      }
      const zone = addZone(draft, z.name ? interpolate(z.name, rootScope) : humanizeId(z.id), spaceIds, z.purpose);
      zone.id = `z:${z.id}`;
      if (z.connects) zone.connects = z.connects;
      symbols.zones[z.id] = zone.id;
    }
    for (const z of zoneStmts) {
      const parentId = symbols.zones[z.id];
      for (const childKey of z.zones) {
        const childId = symbols.zones[childKey];
        if (!childId) {
          diagnostics.push({
            severity: 'error',
            code: 'E_UNKNOWN_ZONE',
            message: `Zone '${z.id}' references unknown child zone '${childKey}'.`,
            line: z.line,
            column: z.column,
          });
        } else {
          nestZone(draft, parentId, childId);
        }
      }
    }

    let portalIdx = 0;
    for (const p of portalStmts) {
      portalIdx++;
      const a = resolveSpace(p.a, p.line, p.column);
      const b = resolveSpace(p.b, p.line, p.column);
      if (!a || !b) continue;
      const openingId = p.via ? openingLookup.get(p.via) : undefined;
      if (p.via && !openingId) {
        diagnostics.push({
          severity: 'warning',
          code: 'W_UNKNOWN_OPENING',
          message: `Portal references unknown opening '${p.via}'.`,
          line: p.line,
          column: p.column,
        });
      }
      const id = `p:${p.id ?? `portal_${portalIdx}`}`;
      draft.portals = [
        ...(draft.portals ?? []),
        {
          id,
          a,
          b,
          ...(openingId ? { openingId } : {}),
          passage: p.directed ? 'a-to-b' : 'both',
          ...(p.attests ? { attests: p.attests } : {}),
          ...(p.name ? { name: interpolate(p.name, rootScope) } : {}),
        },
      ];
    }
  });

  if (diagnostics.some(d => d.severity === 'error')) {
    return { ok: false, diagnostics };
  }

  if (!result.ok) {
    diagnostics.push({
      severity: 'error',
      code: 'E_VALIDATION',
      message: result.error,
      line: 1,
      column: 1,
    });
    return { ok: false, diagnostics };
  }

  // Pass 8: evaluate declarative `expect` intent assertions
  if (expectStmts.length) {
    const desc = describeProject(result.project);
    const spaceDescById = new Map(desc.floors.flatMap(f => f.spaces).map(s => [s.id, s]));
    for (const exp of expectStmts) {
      const chk = exp.check;
      if (chk.kind === 'all-reachable') {
        if (desc.reachability.isolatedSpaceIds.length > 0) {
          const names = desc.reachability.isolatedSpaceIds.map(id => spaceDescById.get(id)?.name ?? id);
          diagnostics.push({
            severity: 'error',
            code: 'E_EXPECT_FAILED',
            message: `Expectation 'all-reachable' failed: isolated space(s): ${names.join(', ')}.`,
            line: exp.line,
            column: exp.column,
          });
        }
      } else if (chk.kind === 'lint-clean') {
        const lints = lintProject(result.project, chk.profile ? { profile: chk.profile } : undefined);
        if (lints.length > 0) {
          const summary = lints.map(w => `${w.code}: ${w.message}`).join('; ');
          diagnostics.push({
            severity: 'error',
            code: 'E_EXPECT_FAILED',
            message: `Expectation 'lint-clean'${chk.profile ? ` (profile ${chk.profile})` : ''} failed with ${lints.length} warning(s): ${summary}`,
            line: exp.line,
            column: exp.column,
          });
        }
      } else if (chk.kind === 'connected') {
        const aRef = interpolate(chk.a, rootScope);
        const bRef = interpolate(chk.b, rootScope);
        const aId = resolveSpace(aRef, exp.line, exp.column);
        const bId = resolveSpace(bRef, exp.line, exp.column);
        if (aId && bId) {
          const sameComp = desc.reachability.components.some(c => c.includes(aId) && c.includes(bId));
          if (!sameComp) {
            diagnostics.push({
              severity: 'error',
              code: 'E_EXPECT_FAILED',
              message: `Expectation 'connected ${aRef} and ${bRef}' failed: no walkable path connects them.`,
              line: exp.line,
              column: exp.column,
            });
          }
        }
      } else if (chk.kind === 'metric') {
        const targetRef = interpolate(chk.target, rootScope);
        const expected = evalNum(chk.value, rootScope, diagnostics, 0);
        let actual: number | null = null;
        if (targetRef === 'total') {
          if (chk.prop === 'area') {
            actual = desc.totalAreaM2;
          } else {
            diagnostics.push({
              severity: 'error',
              code: 'E_INVALID_VALUE',
              message: `'total' only supports '.area', got '.${chk.prop}'.`,
              line: exp.line,
              column: exp.column,
            });
          }
        } else {
          const sid = resolveSpace(targetRef, exp.line, exp.column);
          if (sid) {
            const obj = result.project.objects.find(o => o.id === sid);
            const sp = spaceDescById.get(sid);
            if (obj) {
              if (chk.prop === 'area') {
                actual = objectArea(obj);
              } else if (chk.prop === 'width') {
                actual = sp ? sp.bounds.maxX - sp.bounds.minX : obj.width;
              } else {
                actual = sp ? sp.bounds.maxY - sp.bounds.minY : obj.depth;
              }
            }
          }
        }
        if (actual !== null && !compareMetric(actual, chk.op, expected)) {
          const unit = chk.prop === 'area' ? ' m²' : ' m';
          diagnostics.push({
            severity: 'error',
            code: 'E_EXPECT_FAILED',
            message: `Expectation '${targetRef}.${chk.prop} ${chk.op} ${expected}${unit}' failed: actual is ${actual.toFixed(2)}${unit}.`,
            line: exp.line,
            column: exp.column,
          });
        }
      }
    }
    if (diagnostics.some(d => d.severity === 'error')) {
      return { ok: false, diagnostics };
    }
  }

  return {
    ok: true,
    project: result.project,
    diagnostics,
    symbols,
    ...(projectStmt?.basemap ? { basemap: projectStmt.basemap } : {}),
  };
}
