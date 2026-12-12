import { centroid, distance, pointInRing, ringArea, segmentProjection, toLngLat, toLocal } from '../model/geometry';
import type { Origin, Point, RoofMaterial } from '../model/types';
import { compileDsl } from './compiler';
import type { DslCompileResult } from './types';

export interface OsmPolygon {
  id: string | number;
  tags: Record<string, string>;
  /** Outer ring in WGS84 `[lon, lat]`. */
  ring: [number, number][];
  /** Optional inner courtyard rings in WGS84 `[lon, lat]`. */
  holes?: [number, number][][];
}

export interface OsmNode {
  id: string | number;
  tags: Record<string, string>;
  /** `[lon, lat]` */
  position: [number, number];
}

export interface OsmWall {
  id: string | number;
  tags: Record<string, string>;
  /** Polyline vertices in WGS84 `[lon, lat]`. */
  path: [number, number][];
}

export interface OsmBuildingContext {
  /** Primary matched OSM building footprint + tags, if found. */
  building?: OsmPolygon;
  /** Geometric Intersection-over-Union score `[0..1]` between clicked footprint and matched OSM building. */
  matchIoU?: number;
  /** Overlapping OSM `building:part` 3D sub-volumes (towers, setbacks, penthouses, wings). */
  parts: OsmPolygon[];
  /** Street entrance nodes (`entrance=*`) on/near the building perimeter. */
  entrances: OsmNode[];
  /** OSM Simple Indoor Tagging room / corridor / area polygons (`indoor=room|corridor|area`). */
  indoorRooms: OsmPolygon[];
  /** Optional OSM Simple Indoor Tagging interior partition walls (`indoor=wall`). */
  indoorWalls?: OsmWall[];
  /** Indoor POIs, shops, amenities, stairs and elevators (`level=*`, `shop=*`, `highway=steps|elevator`). */
  indoorNodes: OsmNode[];
}

export interface GenerateOsmDslInput {
  /** Outer footprint ring in WGS84 `[lon, lat]` (from clicked vector basemap or OSM). */
  footprintLngLat: [number, number][];
  /** Optional courtyard hole rings in WGS84 `[lon, lat]`. */
  holesLngLat?: [number, number][][];
  /** Fallback metadata from the clicked basemap feature (e.g. MML storeys & building name). */
  fallback: {
    name: string;
    storeys?: number;
    sourceId?: string | number;
  };
  /** Optional OpenStreetMap S3DB + SIT enrichment context fetched via Overpass. */
  osm?: OsmBuildingContext | null;
  /** Optional project ID to preserve on compile. */
  projectId?: string;
  /** Optional multi-building append target: projects the new building into the existing project's origin
   *  and appends its scoped building/floors/roof/site blocks onto `existingDsl` instead of replacing it. */
  appendTo?: {
    existingDsl: string;
    origin: Origin;
    existingBuildingKeys?: string[];
  };
}

export interface GenerateOsmDslResult {
  dsl: string;
  origin: Origin;
  /** Geographic `[lng, lat]` center of the newly generated building (for camera framing on multi-building sites). */
  focusCenter: [number, number];
  buildingName: string;
  appended: boolean;
  summary: {
    source: 'osm+basemap' | 'basemap';
    storeys: number;
    underground: number;
    partCount: number;
    entranceCount: number;
    indoorRoomCount: number;
    roofShape: string;
    typology: BuildingTypology;
  };
  compiled: DslCompileResult;
}

export type BuildingTypology = 'retail' | 'commercial' | 'transit' | 'public' | 'residential' | 'heritage';

const NAMED_COLORS: Record<string, string> = {
  white: '#e7e4dc',
  beige: '#d8ccb4',
  cream: '#e4dac4',
  yellow: '#d8c28a',
  ochre: '#c9a66b',
  orange: '#b97b55',
  brown: '#8a6859',
  red: '#9b5849',
  maroon: '#7d4b44',
  terracotta: '#a8654e',
  grey: '#95989b',
  gray: '#95989b',
  lightgrey: '#b8bab8',
  lightgray: '#b8bab8',
  darkgrey: '#676b6f',
  darkgray: '#676b6f',
  black: '#46494c',
  green: '#628476',
  blue: '#6c8094',
  copper: '#62897a',
  zinc: '#868d91',
};

const round2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number) => {
  const r = round2(n);
  return Object.is(r, -0) ? '0' : String(r);
};
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s+/g, ' ').trim();
const safeId = (s: string, fallback: string) => {
  const cleaned = s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return cleaned && /^[a-z]/.test(cleaned) ? cleaned : fallback;
};

function parseNum(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const m = v.replace(',', '.').match(/-?\d+(\.\d+)?/);
  if (!m) return undefined;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : undefined;
}

function parseColor(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const s = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  if (/^#[0-9a-f]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return NAMED_COLORS[s.replace(/[\s_-]+/g, '')];
}

function inferTypology(tags: Record<string, string>): BuildingTypology {
  const b = (tags.building ?? '').toLowerCase();
  if (b === 'train_station' || b === 'transportation' || tags.railway === 'station' || tags.public_transport)
    return 'transit';
  if (b === 'retail' || b === 'supermarket' || b === 'mall' || tags.shop === 'department_store' || tags.shop === 'mall')
    return 'retail';
  if (b === 'church' || b === 'cathedral' || b === 'chapel' || b === 'castle' || tags.historic) return 'heritage';
  if (
    b === 'public' ||
    b === 'civic' ||
    b === 'museum' ||
    b === 'university' ||
    b === 'school' ||
    b === 'hospital' ||
    b === 'library' ||
    tags.tourism === 'museum'
  )
    return 'public';
  if (b === 'commercial' || b === 'office' || b === 'hotel' || b === 'industrial') return 'commercial';
  if (b === 'apartments' || b === 'residential' || b === 'house' || b === 'detached' || b === 'terrace')
    return 'residential';
  return 'commercial';
}

function parseRoofDirection(raw: string | undefined, siteBearing = 0): number {
  if (!raw) return 0;
  const s = raw.trim().toUpperCase();
  const compass: Record<string, number> = {
    N: 0,
    NNE: 22.5,
    NE: 45,
    ENE: 67.5,
    E: 90,
    ESE: 112.5,
    SE: 135,
    SSE: 157.5,
    S: 180,
    SSW: 202.5,
    SW: 225,
    WSW: 247.5,
    W: 270,
    WNW: 292.5,
    NW: 315,
    NNW: 337.5,
  };
  const deg = compass[s] ?? parseNum(s) ?? 0;
  return round2((((deg - siteBearing) % 360) + 360) % 360);
}

function parseOsmLevels(raw: string | undefined): number[] {
  if (!raw) return [0];
  const out = new Set<number>();
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    const range = trimmed.match(/^(-?\d+)-(-?\d+)$/);
    if (range) {
      const a = Number(range[1]);
      const b = Number(range[2]);
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      for (let i = lo; i <= hi && out.size < 8; i++) out.add(i);
    } else {
      const n = parseNum(trimmed);
      if (n !== undefined) out.add(Math.round(n));
    }
  }
  return out.size ? [...out].sort((a, b) => a - b) : [0];
}

function inferMaterials(
  tags: Record<string, string>,
  typology: BuildingTypology,
): {
  exteriorPreset: 'limestone' | 'brick' | 'darkBrick' | 'plaster' | 'timber' | 'concrete' | 'glass' | 'metal';
  wallMat: 'brick' | 'stone' | 'plaster' | 'timber' | 'concrete' | 'glass' | 'metal';
  wallColor: string;
  plinthMat: 'stone' | 'brick' | 'plaster' | 'concrete';
  plinthColor: string;
  roofMat?: RoofMaterial;
  roofColor: string;
  floorMat: 'terrazzo' | 'oak' | 'carpet' | 'tile';
} {
  const matTag = (tags['building:material'] ?? tags['building:facade:material'] ?? '').toLowerCase();
  const explicitColor = parseColor(tags['building:colour']);
  const roofMatTag = (tags['roof:material'] ?? '').toLowerCase();
  const explicitRoofColor = parseColor(tags['roof:colour']);
  const startYear = parseNum(tags.start_date);

  let wallMat: 'brick' | 'stone' | 'plaster' | 'timber' | 'concrete' | 'glass' | 'metal' = 'plaster';
  let wallColor = '#cfc8ba';
  let exteriorPreset: 'limestone' | 'brick' | 'darkBrick' | 'plaster' | 'timber' | 'concrete' | 'glass' | 'metal' =
    'plaster';

  if (matTag.includes('brick')) {
    wallMat = 'brick';
    wallColor = explicitColor ?? '#926256';
    exteriorPreset = 'brick';
  } else if (matTag.includes('stone') || matTag.includes('granite') || matTag.includes('sandstone')) {
    wallMat = 'stone';
    wallColor = explicitColor ?? '#cec4b0';
    exteriorPreset = 'limestone';
  } else if (matTag.includes('wood') || matTag.includes('timber')) {
    wallMat = 'timber';
    wallColor = explicitColor ?? '#b4946e';
    exteriorPreset = 'timber';
  } else if (matTag.includes('glass')) {
    wallMat = 'glass';
    wallColor = explicitColor ?? '#7692a6';
    exteriorPreset = 'glass';
  } else if (matTag.includes('metal') || matTag.includes('steel') || matTag.includes('aluminium')) {
    wallMat = 'metal';
    wallColor = explicitColor ?? '#9aa1a8';
    exteriorPreset = 'metal';
  } else if (matTag.includes('concrete') || matTag.includes('cement')) {
    wallMat = 'concrete';
    wallColor = explicitColor ?? '#c1c4c6';
    exteriorPreset = 'concrete';
  } else if (matTag.includes('plaster') || matTag.includes('render') || matTag.includes('stucco')) {
    wallMat = 'plaster';
    wallColor = explicitColor ?? '#d6cfc0';
    exteriorPreset = 'plaster';
  } else if (typology === 'heritage' || typology === 'transit' || (startYear !== undefined && startYear < 1945)) {
    wallMat = 'brick';
    wallColor = explicitColor ?? '#916357';
    exteriorPreset = 'brick';
  } else if (typology === 'residential') {
    wallMat = 'plaster';
    wallColor = explicitColor ?? '#d8d0c1';
    exteriorPreset = 'plaster';
  } else {
    wallMat = 'stone';
    wallColor = explicitColor ?? '#c5c2b9';
    exteriorPreset = 'limestone';
  }

  const plinthMat: 'stone' | 'brick' | 'plaster' | 'concrete' = wallMat === 'concrete' ? 'concrete' : 'stone';
  const plinthColor = typology === 'retail' || typology === 'transit' || typology === 'public' ? '#7f8389' : '#95979a';

  let roofMat: RoofMaterial | undefined;
  let roofColor = explicitRoofColor ?? '#7d8488';
  if (roofMatTag.includes('copper')) {
    roofMat = 'copper';
    if (!explicitRoofColor) roofColor = '#62897a';
  } else if (roofMatTag.includes('tile') || roofMatTag.includes('clay')) {
    roofMat = 'tile';
    if (!explicitRoofColor) roofColor = '#995c48';
  } else if (roofMatTag.includes('slate')) {
    roofMat = 'slate';
    if (!explicitRoofColor) roofColor = '#5d646b';
  } else if (roofMatTag.includes('glass')) {
    roofMat = 'glass';
  } else if (roofMatTag.includes('zinc')) {
    roofMat = 'zinc';
    if (!explicitRoofColor) roofColor = '#848b90';
  } else if (roofMatTag.includes('metal') || roofMatTag.includes('tin') || roofMatTag.includes('steel')) {
    roofMat = 'metal';
    if (!explicitRoofColor) roofColor = '#7d858c';
  } else if (!explicitRoofColor && typology === 'heritage') {
    roofMat = 'copper';
    roofColor = '#62897a';
  }

  const floorMat: 'terrazzo' | 'oak' | 'carpet' | 'tile' =
    typology === 'residential' ? 'oak' : typology === 'commercial' ? 'carpet' : 'terrazzo';

  return { exteriorPreset, wallMat, wallColor, plinthMat, plinthColor, roofMat, roofColor, floorMat };
}

/** Simplify a closed or open 2D polygon: drop closing duplicate, run perpendicular-distance simplification,
 *  and remove tiny segments / near-collinear intermediate vertices so generated DSL stays crisp & fast. */
function cleanRing(raw: Point[], minEdge = 0.45): Point[] {
  const pts = raw.slice();
  if (pts.length > 1 && distance(pts[0], pts[pts.length - 1]) < 0.05) pts.pop();
  const dedup: Point[] = [];
  for (const pt of pts) {
    if (!dedup.length || distance(dedup[dedup.length - 1], pt) >= minEdge) dedup.push([round2(pt[0]), round2(pt[1])]);
  }
  while (dedup.length > 3 && distance(dedup[0], dedup[dedup.length - 1]) < minEdge) dedup.pop();

  // Iterative perpendicular-distance vertex pruning for overly dense OSM traces (keeps corners sharp!)
  const tol = dedup.length > 42 ? 0.9 : dedup.length > 20 ? 0.55 : 0.25;
  const pruned = dedup.slice();
  let changed = true;
  while (changed && pruned.length > 4) {
    changed = false;
    for (let i = 0; i < pruned.length; i++) {
      const prev = pruned[(i - 1 + pruned.length) % pruned.length];
      const curr = pruned[i];
      const next = pruned[(i + 1) % pruned.length];
      if (segmentProjection(curr, prev, next).distance < tol) {
        pruned.splice(i, 1);
        changed = true;
        break;
      }
    }
  }

  // Remove remaining near-collinear intermediate vertices
  const out: Point[] = [];
  for (let i = 0; i < pruned.length; i++) {
    const prev = pruned[(i - 1 + pruned.length) % pruned.length];
    const curr = pruned[i];
    const next = pruned[(i + 1) % pruned.length];
    const ax = curr[0] - prev[0],
      ay = curr[1] - prev[1];
    const bx = next[0] - curr[0],
      by = next[1] - curr[1];
    const la = Math.hypot(ax, ay),
      lb = Math.hypot(bx, by);
    if (la < 1e-4 || lb < 1e-4) continue;
    const cross = Math.abs(ax * by - ay * bx) / (la * lb);
    const dot = (ax * bx + ay * by) / (la * lb);
    if (cross < 0.05 && dot > 0) continue;
    out.push(curr);
  }
  return out.length >= 3 ? out : dedup;
}

/** Ensure ring is clockwise (`signedArea < 0`) so edge normals `(-dy, dx)` point OUTWARD consistently. */
function ensureClockwise(ring: Point[]): Point[] {
  let area2 = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    area2 += a[0] * b[1] - b[0] * a[1];
  }
  return area2 > 0 ? [...ring].reverse() : ring;
}

/** Check whether a closed polygon ring has any non-adjacent intersecting edges. */
function hasSelfIntersection(ring: Point[]): boolean {
  const n = ring.length;
  if (n < 4) return false;
  const ccw = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const intersects = (a: Point, b: Point, c: Point, d: Point) => {
    const d1 = ccw(a, b, c),
      d2 = ccw(a, b, d),
      d3 = ccw(c, d, a),
      d4 = ccw(c, d, b);
    return (
      ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
      ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))
    );
  };
  for (let i = 0; i < n; i++) {
    const a = ring[i];
    const b = ring[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (intersects(a, b, ring[j], ring[(j + 1) % n])) return true;
    }
  }
  return false;
}

/** Outset or inset a simple clockwise polygon by `d` metres (positive = outward). */
function offsetPolygon(ring: Point[], d: number): Point[] {
  const n = ring.length;
  const out: Point[] = [];
  for (let i = 0; i < n; i++) {
    const p0 = ring[(i - 1 + n) % n];
    const p1 = ring[i];
    const p2 = ring[(i + 1) % n];
    const e1x = p1[0] - p0[0],
      e1y = p1[1] - p0[1];
    const e2x = p2[0] - p1[0],
      e2y = p2[1] - p1[1];
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    // For clockwise polygon, outward normal of edge (ex, ey) is (-ey, ex)
    const n1x = -e1y / l1,
      n1y = e1x / l1;
    const n2x = -e2y / l2,
      n2y = e2x / l2;
    let bx = n1x + n2x;
    let by = n1y + n2y;
    const bl = Math.hypot(bx, by);
    if (bl < 1e-3) {
      bx = n1x;
      by = n1y;
    } else {
      bx /= bl;
      by /= bl;
    }
    const denom = Math.max(0.45, bx * n1x + by * n1y);
    const scale = Math.min(Math.abs(d) * 2.2, Math.abs(d) / denom) * Math.sign(d);
    out.push([round2(p1[0] + bx * scale), round2(p1[1] + by * scale)]);
  }
  return out;
}

/** Find a clean interior anchor point well inside `ring` (grid search fallback when centroid falls in a concavity). */
function findInteriorPoint(ring: Point[], holes: Point[][] = []): Point {
  const closed = [...ring, ring[0]];
  const closedHoles = holes.map(h => [...h, h[0]]);
  const inside = (pt: Point) => pointInRing(pt, closed) && !closedHoles.some(h => pointInRing(pt, h));
  const c = centroid(ring);
  const edgeClearance = (pt: Point) => {
    let minD = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const d = segmentProjection(pt, ring[i], ring[(i + 1) % ring.length]).distance;
      if (d < minD) minD = d;
    }
    for (const h of holes) {
      for (let i = 0; i < h.length; i++) {
        const d = segmentProjection(pt, h[i], h[(i + 1) % h.length]).distance;
        if (d < minD) minD = d;
      }
    }
    return minD;
  };
  let best: Point = c;
  let bestClear = inside(c) ? edgeClearance(c) : -1;
  const xs = ring.map(p => p[0]);
  const ys = ring.map(p => p[1]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const steps = 10;
  for (let ix = 1; ix < steps; ix++) {
    for (let iy = 1; iy < steps; iy++) {
      const pt: Point = [minX + ((maxX - minX) * ix) / steps, minY + ((maxY - minY) * iy) / steps];
      if (!inside(pt)) continue;
      const cl = edgeClearance(pt);
      if (cl > bestClear) {
        bestClear = cl;
        best = pt;
      }
    }
  }
  return [round2(best[0]), round2(best[1])];
}

/** Compute optimal site origin & bearing aligned to the longest straight exterior wall. */
function computeAlignedOrigin(footprintLngLat: [number, number][]): Origin {
  const pts = footprintLngLat.slice();
  if (pts.length > 1 && distance(pts[0], pts[pts.length - 1]) < 1e-7) pts.pop();
  const lon0 = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const lat0 = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const mPerLat = 111320;
  const mPerLon = 111320 * Math.cos((lat0 * Math.PI) / 180);

  let bestLen = 0;
  let bestBearing = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = (b[0] - a[0]) * mPerLon;
    const dy = (b[1] - a[1]) * mPerLat;
    const len = Math.hypot(dx, dy);
    if (len > bestLen) {
      bestLen = len;
      // Bearing clockwise from True North for vector (dx, dy)
      let deg = (Math.atan2(dx, dy) * 180) / Math.PI;
      // Normalize to [-45, 45) so +Y stays roughly North while aligning orthogonal facades!
      while (deg >= 45) deg -= 90;
      while (deg < -45) deg += 90;
      bestBearing = round2(deg);
    }
  }
  return [Number(lon0.toFixed(7)), Number(lat0.toFixed(7)), bestBearing];
}

/** Major-axis ridge segment for gabled/hipped roofs. */
function computeRoofRidge(ring: Point[], hipInset = 0.2): [Point, Point] {
  const xs = ring.map(p => p[0]);
  const ys = ring.map(p => p[1]);
  const minX = Math.min(...xs),
    maxX = Math.max(...xs),
    minY = Math.min(...ys),
    maxY = Math.max(...ys);
  const w = maxX - minX,
    d = maxY - minY;
  const cx = (minX + maxX) / 2,
    cy = (minY + maxY) / 2;
  if (w >= d) {
    const inset = Math.min(w * hipInset, d * 0.45);
    return [
      [round2(minX + inset), round2(cy)],
      [round2(maxX - inset), round2(cy)],
    ];
  }
  const inset = Math.min(d * hipInset, w * 0.45);
  return [
    [round2(cx), round2(minY + inset)],
    [round2(cx), round2(maxY - inset)],
  ];
}

function polyStr(pts: Point[]): string {
  return pts.map(([x, y]) => `(${fmt(x)}, ${fmt(y)})`).join(' ');
}

function doorTypeFromOsm(
  tags: Record<string, string>,
  typology: BuildingTypology,
  isMain: boolean,
): 'vestibule' | 'storefront' | 'revolving' | 'arch' | 'double' | 'hinged' {
  const doorTag = (tags.door ?? '').toLowerCase();
  if (doorTag === 'revolving') return 'revolving';
  if (typology === 'heritage' && isMain) return 'arch';
  if (isMain && (typology === 'retail' || typology === 'transit')) return 'vestibule';
  if (isMain && (typology === 'commercial' || typology === 'public')) return 'storefront';
  if (doorTag === 'sliding' || doorTag === 'hinged') return isMain ? 'storefront' : 'double';
  return typology === 'residential' ? 'double' : 'storefront';
}

interface SnappedEntrance {
  edgeIndex: number;
  offset: number;
  width: number;
  height: number;
  name: string;
  doorType: 'vestibule' | 'storefront' | 'revolving' | 'arch' | 'double' | 'hinged';
  wheelchair?: 'yes' | 'limited' | 'no';
  access?: string;
  isMain: boolean;
  worldPos: Point;
  edgeAngleDeg: number;
}

/** Return true if two closed polygon rings have any intersecting edges. */
function ringsIntersect(a: Point[], b: Point[]): boolean {
  const ccw = (p: Point, q: Point, r: Point) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const hit = (p1: Point, p2: Point, q1: Point, q2: Point) => {
    const d1 = ccw(p1, p2, q1),
      d2 = ccw(p1, p2, q2),
      d3 = ccw(q1, q2, p1),
      d4 = ccw(q1, q2, p2);
    return (
      ((d1 > 1e-6 && d2 < -1e-6) || (d1 < -1e-6 && d2 > 1e-6)) &&
      ((d3 > 1e-6 && d4 < -1e-6) || (d3 < -1e-6 && d4 > 1e-6))
    );
  };
  for (let i = 0; i < a.length; i++) {
    const a1 = a[i],
      a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j++) {
      if (hit(a1, a2, b[j], b[(j + 1) % b.length])) return true;
    }
  }
  return false;
}

/** Strict check that a courtyard hole lies completely inside `outer` without self-intersection or edge crossings. */
function isValidHole(hole: Point[], outer: Point[]): boolean {
  if (hole.length < 3 || hasSelfIntersection(hole)) return false;
  const outerClosed = [...outer, outer[0]];
  const outerArea = Math.abs(ringArea(outerClosed));
  const holeArea = Math.abs(ringArea([...hole, hole[0]]));
  if (holeArea < 12 || holeArea >= outerArea * 0.85) return false;
  if (!hole.every(pt => pointInRing(pt, outerClosed))) return false;
  if (ringsIntersect(hole, outer)) return false;
  return true;
}

/**
 * Algorithmically generate a complete, readable, `compileDsl()`-verified Kerros DSL model
 * from a clicked map building footprint + optional OpenStreetMap S3DB / Simple Indoor Tagging context.
 * When `input.appendTo` is provided, appends the new building cleanly into the existing multi-building DSL.
 */
export function generateDslFromOsm(input: GenerateOsmDslInput): GenerateOsmDslResult {
  const osmBuilding = input.osm?.building;
  const tags: Record<string, string> = { ...(osmBuilding?.tags ?? {}) };
  // Use OSM's outer ring only when it geometrically agrees with the clicked footprint (IoU >= 0.45),
  // preventing a merged OSM city-block polygon from swallowing a single clicked building!
  const goodGeometryMatch = input.osm?.matchIoU === undefined || input.osm.matchIoU >= 0.45;
  const useOsmRing = Boolean(osmBuilding && osmBuilding.ring.length >= 3 && goodGeometryMatch);
  const rawFootprint = useOsmRing ? osmBuilding!.ring : input.footprintLngLat;
  // Never mix an OSM outer ring with MML inner holes (different geometries/offsets can cross each other).
  const rawHoles = useOsmRing ? (osmBuilding?.holes ?? []) : (input.holesLngLat ?? []);

  const isAppend = Boolean(input.appendTo?.existingDsl?.trim());
  const origin = isAppend ? input.appendTo!.origin : computeAlignedOrigin(rawFootprint);
  const localRaw = rawFootprint.map(pt => toLocal(pt, origin));
  let ring = ensureClockwise(cleanRing(localRaw, localRaw.length > 28 ? 0.85 : 0.45));
  if (hasSelfIntersection(ring)) {
    const gentle = ensureClockwise(cleanRing(localRaw, 0.25));
    if (gentle.length >= 3 && !hasSelfIntersection(gentle)) ring = gentle;
  }
  const holes = rawHoles
    .map(h => {
      const localH = h.map(pt => toLocal(pt, origin));
      return cleanRing(localH, localH.length > 16 ? 1.1 : 0.6);
    })
    .filter(h => isValidHole(h, ring));

  // Aggregate S3DB tags from the area-weighted dominant `building:part` whenever the outer building
  // omits levels, height, facade material/colour, or roof attributes (very common on OSM landmarks!).
  const mainArea = Math.max(1, Math.abs(ringArea([...ring, ring[0]])));
  let dominantPart: { tags: Record<string, string>; area: number } | undefined;
  for (const part of input.osm?.parts ?? []) {
    if (part.tags['building:part'] === 'roof') continue;
    const pRing = cleanRing(part.ring.map(pt => toLocal(pt, origin)));
    if (pRing.length < 3) continue;
    const pArea = Math.abs(ringArea([...pRing, pRing[0]]));
    if (pArea < mainArea * 0.12) continue;
    if (!dominantPart || pArea > dominantPart.area) {
      dominantPart = { tags: part.tags, area: pArea };
    }
  }
  if (dominantPart) {
    for (const k of [
      'building:levels',
      'height',
      'building:material',
      'building:colour',
      'roof:shape',
      'roof:material',
      'roof:colour',
      'roof:height',
      'roof:direction',
    ]) {
      if (!tags[k] && dominantPart.tags[k]) tags[k] = dominantPart.tags[k];
    }
  }

  const buildingName =
    tags.name?.trim() ||
    tags['addr:housename']?.trim() ||
    (tags['addr:street'] && tags['addr:housenumber']
      ? `${tags['addr:street']} ${tags['addr:housenumber']}`
      : input.fallback.name || 'Adopted Building');

  // Ensure unique building key when appending consecutive buildings into a multi-building DSL project
  const usedKeys = new Set<string>(input.appendTo?.existingBuildingKeys ?? []);
  if (isAppend && input.appendTo?.existingDsl) {
    for (const m of input.appendTo.existingDsl.matchAll(/^\s*building\s+([a-zA-Z0-9_]+)/gm)) {
      usedKeys.add(m[1]);
    }
  }
  const baseKey = safeId(buildingName, 'building_main');
  let bKey = baseKey;
  let suffix = 2;
  while (usedKeys.has(bKey)) bKey = `${baseKey}_${suffix++}`;

  const pfx = isAppend ? `${bKey}_` : '';
  const shellTpl = isAppend ? `facade_shell_${bKey}` : 'facade_shell';
  const parcelId = `${pfx}site_parcel`;
  const focusCenter = toLngLat(centroid(ring), origin) as [number, number];
  const typology = inferTypology(tags);
  const mats = inferMaterials(tags, typology);

  // Determine vertical stack (underground + above-ground storeys + storey heights)
  const osmLevels = parseNum(tags['building:levels']);
  const osmHeight = parseNum(tags.height);
  const osmUnderground = Math.min(2, Math.max(0, Math.round(parseNum(tags['building:levels:underground']) ?? 0)));
  const defaultStoreyH = typology === 'residential' ? 3.2 : typology === 'retail' || typology === 'transit' ? 4.0 : 3.6;
  const groundH =
    typology === 'retail' || typology === 'transit' || typology === 'public'
      ? 4.4
      : typology === 'commercial'
        ? 4.0
        : 3.3;

  let storeys = Math.round(osmLevels ?? input.fallback.storeys ?? 0);
  if (storeys <= 0 && osmHeight) {
    storeys = Math.max(1, Math.round(osmHeight / defaultStoreyH));
  }
  storeys = Math.max(1, Math.min(18, storeys || 3));

  let upperH = defaultStoreyH;
  if (osmHeight && storeys > 1) {
    const estUpper = (osmHeight - groundH) / (storeys - 1);
    if (estUpper >= 2.6 && estUpper <= 5.5) upperH = round2(estUpper);
  }
  const mainRoofZ = round2(groundH + (storeys - 1) * upperH);

  // Extract OSM `building:part` architectural massing sub-volumes (towers, penthouses, setbacks, cantilevers)
  // Emitted as first-class `part ...` blocks on `building` instead of cluttering the interior floor list!
  interface MassingPart {
    ring: Point[];
    baseZ: number;
    topZ: number;
    wallMat: 'brick' | 'stone' | 'plaster' | 'timber' | 'concrete' | 'glass' | 'metal';
    wallColor: string;
    roofShape: string;
    roofMat?: RoofMaterial;
    roofColor: string;
    roofDir: number;
    roofRise: number;
    name: string;
    osmId: string | number;
  }
  const massingParts: MassingPart[] = [];
  const closedMainRing = [...ring, ring[0]];
  for (const part of input.osm?.parts ?? []) {
    const rawPartLocal = part.ring.map(pt => toLocal(pt, origin));
    const pRing = ensureClockwise(cleanRing(rawPartLocal, rawPartLocal.length > 16 ? 0.9 : 0.45));
    if (pRing.length < 3 || hasSelfIntersection(pRing)) continue;
    const pArea = Math.abs(ringArea([...pRing, pRing[0]]));
    if (pArea < 6) continue;
    // Reject foreign parts from neighboring buildings in a merged block
    const pCenter = centroid(pRing);
    if (!pointInRing(pCenter, closedMainRing)) continue;
    const pLevels = parseNum(part.tags['building:levels']);
    const pHeight = parseNum(part.tags.height) ?? (pLevels ? round2(pLevels * upperH) : undefined);
    if (!pHeight) continue;
    const pMinRaw =
      parseNum(part.tags.min_height) ??
      (parseNum(part.tags['building:min_level']) ? parseNum(part.tags['building:min_level'])! * upperH : undefined);
    const pRoofShape = (part.tags['roof:shape'] ?? 'flat').toLowerCase();
    const hasDistinctCap =
      (pRoofShape === 'dome' || pRoofShape === 'onion' || pRoofShape === 'pyramidal') && pHeight >= mainRoofZ - 0.5;
    // Only emit parts that genuinely rise above the main roofline, form a distinct cupola/dome cap,
    // or form a true exterior cantilever projecting outside the main footprint (never buried Z-fighting slabs!)
    const risesAbove = pHeight > mainRoofZ + 1.0;
    const protrudesOutside = !pRing.every(pt => pointInRing(pt, closedMainRing));
    const isCantilever =
      pMinRaw !== undefined && pMinRaw > 1.5 && pHeight > pMinRaw + 1.2 && (risesAbove || protrudesOutside);
    if (!risesAbove && !isCantilever && !hasDistinctCap) continue;
    if (!isCantilever && !hasDistinctCap && pArea > mainArea * 0.96) continue;
    const baseZ = round2(
      risesAbove
        ? Math.max(mainRoofZ - 0.05, pMinRaw ?? mainRoofZ)
        : hasDistinctCap
          ? Math.max(mainRoofZ - 0.05, pMinRaw ?? Math.max(0, pHeight - 3))
          : (pMinRaw ?? Math.max(0, pHeight - 3)),
    );
    const topZ = round2(Math.min(pHeight, mainRoofZ + 52));
    if (topZ <= baseZ + 0.6) continue;
    const pMats = inferMaterials({ ...tags, ...part.tags }, typology);
    const pRoofRise =
      pRoofShape === 'flat' ? 0 : round2(Math.max(1.8, Math.min(8.5, parseNum(part.tags['roof:height']) ?? 3.4)));
    massingParts.push({
      ring: pRing,
      baseZ,
      topZ,
      wallMat: pMats.wallMat,
      wallColor: pMats.wallColor,
      roofShape: pRoofShape,
      roofMat: pMats.roofMat,
      roofColor: pMats.roofColor,
      roofDir: parseRoofDirection(part.tags['roof:direction'], origin[2] ?? 0),
      roofRise: pRoofRise,
      name: part.tags.name ?? `Building Part ${massingParts.length + 1}`,
      osmId: part.id,
    });
  }
  massingParts.sort((a, b) => b.topZ - a.topZ);
  massingParts.splice(16);

  // Snap OSM street entrances onto ground-floor exterior wall edges
  const entrances: SnappedEntrance[] = [];
  const edgeLen = (idx: number) => distance(ring[idx], ring[(idx + 1) % ring.length]);
  for (const node of input.osm?.entrances ?? []) {
    const pt = toLocal(node.position, origin);
    let bestEdge = -1;
    let bestDist = Infinity;
    let bestOff = 0;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const proj = segmentProjection(pt, a, b);
      if (proj.distance < bestDist && proj.length >= 2.4) {
        bestDist = proj.distance;
        bestEdge = i;
        bestOff = proj.t * proj.length;
      }
    }
    if (bestEdge < 0 || bestDist > 4.5) continue;
    const len = edgeLen(bestEdge);
    const isMain = node.tags.entrance === 'main' || entrances.length === 0;
    const dtype = doorTypeFromOsm(node.tags, typology, isMain);
    const desiredW =
      dtype === 'vestibule'
        ? 5.6
        : dtype === 'storefront'
          ? 4.4
          : dtype === 'revolving'
            ? 4.2
            : dtype === 'arch'
              ? 3.8
              : 1.8;
    const w = round2(Math.min(desiredW, Math.max(1.2, len - 1.2)));
    const off = round2(Math.max(w / 2 + 0.45, Math.min(len - w / 2 - 0.45, bestOff)));
    // Avoid overlapping another door on the same edge
    if (entrances.some(e => e.edgeIndex === bestEdge && Math.abs(e.offset - off) < (e.width + w) / 2 + 0.6)) continue;
    const a = ring[bestEdge];
    const b = ring[(bestEdge + 1) % ring.length];
    const t = off / len;
    const snappedPt: Point = [round2(a[0] + (b[0] - a[0]) * t), round2(a[1] + (b[1] - a[1]) * t)];
    // For clockwise polygon, edge runs a->b with outward normal (-dy, dx).
    // Fixture canopy/sign local -Y points outward when local +X points along b->a!
    const edgeAngleDeg = round2((Math.atan2(a[1] - b[1], a[0] - b[0]) * 180) / Math.PI);
    const label =
      node.tags.name ||
      (node.tags.ref
        ? `Entrance ${node.tags.ref}`
        : isMain
          ? `${buildingName} Main Entrance`
          : `Street Entrance ${entrances.length + 1}`);
    const wcRaw = (node.tags.wheelchair ?? '').toLowerCase();
    const wheelchair = wcRaw === 'yes' || wcRaw === 'limited' || wcRaw === 'no' ? wcRaw : undefined;
    const access = node.tags.access?.trim() || undefined;
    entrances.push({
      edgeIndex: bestEdge,
      offset: off,
      width: w,
      height: round2(Math.min(groundH - 0.45, isMain ? 3.6 : 2.8)),
      name: label,
      doorType: dtype,
      wheelchair,
      access,
      isMain,
      worldPos: snappedPt,
      edgeAngleDeg,
    });
    if (entrances.length >= 6) break;
  }

  // Fallback main entrance on the longest street-facing facade if OSM had no tagged entrances
  if (!entrances.length) {
    let bestEdge = 0;
    let maxL = 0;
    for (let i = 0; i < ring.length; i++) {
      const l = edgeLen(i);
      if (l > maxL) {
        maxL = l;
        bestEdge = i;
      }
    }
    const a = ring[bestEdge];
    const b = ring[(bestEdge + 1) % ring.length];
    const dtype = doorTypeFromOsm({}, typology, true);
    const w = round2(
      Math.min(dtype === 'vestibule' ? 5.2 : dtype === 'storefront' ? 4.2 : 2.2, Math.max(1.4, maxL - 1.2)),
    );
    entrances.push({
      edgeIndex: bestEdge,
      offset: round2(maxL / 2),
      width: w,
      height: round2(Math.min(groundH - 0.45, 3.5)),
      name: `${buildingName} Main Entrance`,
      doorType: dtype,
      isMain: true,
      worldPos: [round2((a[0] + b[0]) / 2), round2((a[1] + b[1]) / 2)],
      edgeAngleDeg: round2((Math.atan2(a[1] - b[1], a[0] - b[0]) * 180) / Math.PI),
    });
  }

  // Find a safe vertical core interior location (clear of walls & entrances)
  const corePt = findInteriorPoint(ring, holes);
  const closedMain = [...ring, ring[0]];
  const closedHoles = holes.map(h => [...h, h[0]]);
  const insideMain = (pt: Point) => pointInRing(pt, closedMain) && !closedHoles.some(h => pointInRing(pt, h));
  const wallClearance = (pt: Point) => {
    let minD = Infinity;
    for (let i = 0; i < ring.length; i++) {
      const d = segmentProjection(pt, ring[i], ring[(i + 1) % ring.length]).distance;
      if (d < minD) minD = d;
    }
    for (const h of holes) {
      for (let i = 0; i < h.length; i++) {
        const d = segmentProjection(pt, h[i], h[(i + 1) % h.length]).distance;
        if (d < minD) minD = d;
      }
    }
    return minD;
  };

  // Synthesize a clean architectural structural column bay + ceiling light positions strictly inside the hall
  const colPts: Point[] = [];
  const lightPts: Point[] = [];
  if (mainArea > 140) {
    const rxs = ring.map(p => p[0]);
    const rys = ring.map(p => p[1]);
    const minX = Math.min(...rxs),
      maxX = Math.max(...rxs),
      minY = Math.min(...rys),
      maxY = Math.max(...rys);
    const colStep = mainArea > 1200 ? 11 : 8.5;
    for (let x = minX + colStep * 0.6; x < maxX - 2.5 && colPts.length < 12; x += colStep) {
      for (let y = minY + colStep * 0.6; y < maxY - 2.5 && colPts.length < 12; y += colStep) {
        const pt: Point = [round2(x), round2(y)];
        if (insideMain(pt) && wallClearance(pt) >= 3.0 && distance(pt, corePt) >= 4.2) {
          colPts.push(pt);
        }
      }
    }
    const lStep = Math.max(10, Math.sqrt(mainArea) / 2.4);
    for (let x = minX + lStep * 0.45; x < maxX - 2 && lightPts.length < 4; x += lStep) {
      for (let y = minY + lStep * 0.45; y < maxY - 2 && lightPts.length < 4; y += lStep) {
        const pt: Point = [round2(x), round2(y)];
        if (insideMain(pt) && wallClearance(pt) >= 2.2) lightPts.push(pt);
      }
    }
    if (!lightPts.length && insideMain(corePt)) lightPts.push(corePt);
  }

  // Filter OSM indoor rooms (`indoor=room|corridor`) grouped by integer level (preserving multi-level `spans`)
  const indoorRoomsByLevel = new Map<number, { name: string; ring: Point[]; mat: string; spanLevels: number[] }[]>();
  let totalIndoorRooms = 0;
  for (const ir of input.osm?.indoorRooms ?? []) {
    const rPts = cleanRing(
      ir.ring.map(pt => toLocal(pt, origin)),
      0.3,
    );
    if (rPts.length < 3 || hasSelfIntersection(rPts)) continue;
    const c = centroid(rPts);
    if (!insideMain(c)) continue;
    // Keep only rooms whose vertices lie inside the building envelope
    if (rPts.some(p => !insideMain(p))) continue;
    const levels = parseOsmLevels(ir.tags.level);
    const lvl = levels[0];
    const list = indoorRoomsByLevel.get(lvl) ?? [];
    if (list.length >= 16) continue;
    const rName = ir.tags.name || ir.tags.ref || ir.tags.room || ir.tags.shop || `Room ${list.length + 1}`;
    const rMat = ir.tags.indoor === 'corridor' ? 'terrazzo' : mats.floorMat;
    list.push({ name: rName, ring: rPts, mat: rMat, spanLevels: levels });
    indoorRoomsByLevel.set(lvl, list);
    totalIndoorRooms++;
  }

  // Filter OSM indoor partition walls (`indoor=wall`) grouped by integer level
  const indoorWallsByLevel = new Map<number, Point[][]>();
  for (const iw of input.osm?.indoorWalls ?? []) {
    const pts = iw.path.map(pt => toLocal(pt, origin)).filter(p => insideMain(p));
    if (pts.length < 2) continue;
    const lvl = parseOsmLevels(iw.tags.level)[0];
    const list = indoorWallsByLevel.get(lvl) ?? [];
    if (list.length >= 24) continue;
    list.push(pts.map(([x, y]) => [round2(x), round2(y)]));
    indoorWallsByLevel.set(lvl, list);
  }

  // Filter OSM indoor POI nodes (`shop=*`, `amenity=*`) inside the building
  const poisByLevel = new Map<number, { name: string; pos: Point; symbol: string }[]>();
  for (const node of input.osm?.indoorNodes ?? []) {
    const pt = toLocal(node.position, origin);
    if (!insideMain(pt)) continue;
    const name = node.tags.name || node.tags.shop || node.tags.amenity;
    if (!name) continue;
    const lvl = Math.round(parseNum(node.tags.level) ?? 0);
    const list = poisByLevel.get(lvl) ?? [];
    if (list.length >= 8) continue;
    const sym = node.tags.amenity === 'toilets' ? 'service' : node.tags.amenity === 'cafe' ? 'info' : 'info';
    list.push({ name, pos: [round2(pt[0]), round2(pt[1])], symbol: sym });
    poisByLevel.set(lvl, list);
  }

  // Roof shape, orientation, material & heights
  const rawRoofShape = (tags['roof:shape'] ?? (typology === 'heritage' ? 'hipped' : 'flat')).toLowerCase();
  const roofShape =
    rawRoofShape === 'gabled' ||
    rawRoofShape === 'hipped' ||
    rawRoofShape === 'pyramidal' ||
    rawRoofShape === 'skillion' ||
    rawRoofShape === 'dome' ||
    rawRoofShape === 'onion' ||
    rawRoofShape === 'mansard' ||
    rawRoofShape === 'flat'
      ? rawRoofShape
      : rawRoofShape === 'many' ||
          rawRoofShape === 'complex' ||
          rawRoofShape === 'half-hipped' ||
          rawRoofShape === 'gambrel' ||
          rawRoofShape === 'saltbox'
        ? 'hipped'
        : 'flat';
  const roofDir = parseRoofDirection(tags['roof:direction'], origin[2] ?? 0);
  const roofRise =
    roofShape === 'flat'
      ? 0
      : round2(
          Math.max(2.2, Math.min(7.0, parseNum(tags['roof:height']) ?? (parseNum(tags['roof:levels']) ?? 1) * 2.8)),
        );

  // Build clean, idiomatic Kerros DSL!
  const lines: string[] = [];
  const sourceNote = osmBuilding
    ? `Auto-generated from OpenStreetMap (${tags.building ?? 'building'}${tags['start_date'] ? `, ${tags['start_date']}` : ''}${tags.architect ? ` · ${tags.architect}` : ''}) + basemap footprint`
    : `Auto-generated from basemap footprint (${storeys} storeys)`;

  if (!isAppend) {
    lines.push(`# kerros-osm-dsl-v3`);
    lines.push(`project "${esc(buildingName)}" {`);
    lines.push(`  origin (${origin[0]}, ${origin[1]}, ${origin[2] ?? 0})`);
    lines.push(`  basemap map`);
    lines.push(`  city-buildings on`);
    lines.push(`  cadastre off`);
    lines.push(`  lighting day`);
    lines.push(`  view 3d`);
    lines.push(`  camera bearing 135 pitch 55`);
    lines.push(`  datum "Ground level = 0 m"`);
    lines.push(`  description "${esc(sourceNote)}"`);
    lines.push(`  initial site`);
    lines.push(`}`);
    lines.push('');
  } else {
    lines.push(`# Added from map · ${esc(buildingName)}`);
  }

  // First-class building header with native `source`, `meta`, and OSM `building:part` massing volumes
  const srcClause =
    input.fallback.sourceId !== undefined
      ? ` source ${typeof input.fallback.sourceId === 'number' ? input.fallback.sourceId : `"${esc(String(input.fallback.sourceId))}"`}`
      : '';
  const metaTokens: string[] = [];
  if (osmBuilding) metaTokens.push(`osm "way/${osmBuilding.id}"`);
  if (tags['addr:street'] && tags['addr:housenumber']) {
    metaTokens.push(`address "${esc(`${tags['addr:street']} ${tags['addr:housenumber']}`)}"`);
  }
  const startYr = parseNum(tags.start_date);
  if (startYr !== undefined && Number.isInteger(startYr) && startYr > 1000 && startYr < 2200) {
    metaTokens.push(`year ${startYr}`);
  }
  if (tags.architect) metaTokens.push(`architect "${esc(tags.architect)}"`);
  if (tags.wheelchair) metaTokens.push(`wheelchair "${esc(tags.wheelchair)}"`);
  metaTokens.push(`typology "${typology}"`);

  if (metaTokens.length || massingParts.length) {
    lines.push(`building ${bKey} "${esc(buildingName)}" exterior ${mats.exteriorPreset}${srcClause} {`);
    if (metaTokens.length) lines.push(`  meta ${metaTokens.join(' ')}`);
    massingParts.forEach((mp, idx) => {
      const pH = round2(mp.topZ - mp.baseZ);
      lines.push(
        `  part ${pfx}part_${idx + 1} "${esc(mp.name)}" polygon ${polyStr(mp.ring)} base ${fmt(mp.baseZ)}m height ${fmt(pH)}m material ${mp.wallMat} color "${mp.wallColor}" meta osm "way/${mp.osmId}"`,
      );
    });
    lines.push(`}`);
  } else {
    lines.push(`building ${bKey} "${esc(buildingName)}" exterior ${mats.exteriorPreset}${srcClause}`);
  }
  lines.push('');

  // Define the surveyed polygon and its holes once. Wall and window statements
  // follow that outline, preserving the edge IDs used by the snapped entrances.
  const floorColor = mats.floorMat === 'oak' ? '#cdb38d' : mats.floorMat === 'carpet' ? '#cdd1d4' : '#e4dfd4';
  const sharedPlate = storeys + osmUnderground > 1;
  const plate = (id: string, label: string, material: string, color: string) => {
    lines.push(
      `  room "${id}_hall" "${label}" polygon ${polyStr(ring)} material ${material} color "${color}" independent`,
    );
    for (const h of holes) lines.push(`  hole in "${id}_hall" polygon ${polyStr(h)}`);
  };
  if (sharedPlate) {
    lines.push(`template ${shellTpl}(id, label${osmUnderground ? ', finish, tint' : ''}) {`);
    plate('{id}', '{label}', osmUnderground ? '"{finish}"' : mats.floorMat, osmUnderground ? '{tint}' : floorColor);
    lines.push('}', '');
  }
  const emitShell = (id: string, label: string, wallH: number, level: number) => {
    const finish = level < 0 ? 'terrazzo' : mats.floorMat;
    const tint = level < 0 ? '#dcd8cf' : floorColor;
    if (sharedPlate) {
      const args = osmUnderground ? `, "${finish}", "${tint}"` : '';
      lines.push(`  use ${shellTpl}("${id}", "${label}"${args})`);
    } else plate(id, label, finish, tint);
    const mat = level <= 0 ? mats.plinthMat : mats.wallMat;
    const color = level <= 0 ? mats.plinthColor : mats.wallColor;
    lines.push(
      `  wall "${id}" around "${id}_hall" thickness 0.48m height ${fmt(wallH)}m material ${mat} color "${color}"`,
    );
  };

  const gBay = typology === 'retail' || typology === 'transit' ? 4.4 : 4.0;
  const gWinW = typology === 'retail' || typology === 'transit' ? 2.85 : 2.1;
  const gWinH = round2(Math.min(groundH - 0.9, typology === 'retail' || typology === 'transit' ? 3.2 : 2.2));
  const uBay = typology === 'residential' ? 3.6 : 4.0;
  const uWinW = typology === 'residential' ? 1.5 : 1.95;
  const uWinH = round2(Math.min(upperH - 1.15, typology === 'residential' ? 1.75 : 2.2));

  const emitWindows = (flKey: string, isGround: boolean) => {
    const width = isGround ? gWinW : uWinW;
    const minEdge = fmt(width + (isGround ? 1.4 : 1.2));
    lines.push(
      `  windows "${isGround ? 'Ground' : 'Facade'} glazing" on "${flKey}" bay ${isGround ? gBay : uBay}m width ${width}m height ${isGround ? gWinH : uWinH}m min-edge ${minEdge}m color "#524d47"`,
    );
  };

  // Point lists preserve irregular grid omissions near walls, courtyards and the core.
  const emitInterior = (id: string, height: string, mount: string) => {
    const row = (points: Point[], statement: (index: string, pos: string) => string) => {
      if (!points.length) return;
      if (points.length === 1) {
        lines.push(`  ${statement('0', polyStr(points))}`);
        return;
      }
      lines.push(`  for i, x, y in ${polyStr(points)} {`, `    ${statement('{i}', '(x, y)')}`, '  }');
    };
    row(
      colPts,
      (i, pt) =>
        `fixture column "${id}_col_${i}" "Structural Column" at ${pt} size 0.52m x 0.52m height ${height} color "#dad5cb"`,
    );
    row(
      lightPts,
      (i, pt) =>
        `object light "${id}_lgt_${i}" "Ceiling Luminaire" at ${pt} kelvin 3400 intensity 48 range 16m mount ${mount}`,
    );
  };
  const intTpl = `${pfx}interior`;
  const plainStoreys = Array.from({ length: storeys }, (_, i) => i).filter(i => !indoorRoomsByLevel.has(i));
  const useIntTpl = plainStoreys.length > 1 && colPts.length + lightPts.length >= 2;
  if (useIntTpl) {
    lines.push(`template ${intTpl}(id, col_h, mount_h) {`);
    emitInterior('{id}', 'col_h', 'mount_h');
    lines.push('}', '');
  }
  const mainFloorIds: string[] = [];
  for (let u = osmUnderground; u >= 1; u--) mainFloorIds.push(`${pfx}b${u}`);
  for (let s = 1; s <= storeys; s++) mainFloorIds.push(`${pfx}f${s}`);

  const emitCore = () => {
    if (mainFloorIds.length < 2) return;
    lines.push(
      `  stair ${pfx}core_stair "Main Stair" at (${fmt(corePt[0])}, ${fmt(corePt[1])}) size 2.8m x 2.8m model spiral serves [${mainFloorIds.join(', ')}]`,
    );
    const liftPt: Point = [round2(corePt[0] + 3.2), corePt[1]];
    if (insideMain(liftPt)) {
      lines.push(
        `  elevator ${pfx}core_lift "Main Lift" at (${fmt(liftPt[0])}, ${fmt(liftPt[1])}) size 2.0m x 2.0m doors [front] serves [${mainFloorIds.join(', ')}]`,
      );
    }
  };

  for (let u = osmUnderground; u >= 1; u--) {
    const flKey = `${pfx}b${u}`;
    lines.push(
      `floor ${flKey} "Basement -${u}" building ${bKey} elevation ${fmt(-u * 3.4)}m height 3.4m code "-${u}" {`,
    );
    emitShell(flKey, `Basement -${u} Hall`, 3.26, -u);
    if (u === osmUnderground) emitCore();
    lines.push('}', '');
  }

  // Group only consecutive upper floors without mapped indoor details. The
  // ground floor and every annotated storey remain individually editable.
  const mapped = (s: number) =>
    indoorRoomsByLevel.has(s - 1) || indoorWallsByLevel.has(s - 1) || poisByLevel.has(s - 1);
  const runs: { start: number; end: number }[] = [];
  for (let s = 1; s <= storeys; s++) {
    const last = runs.at(-1);
    if (last && s > 2 && !mapped(s) && !mapped(s - 1)) last.end = s;
    else runs.push({ start: s, end: s });
  }
  // Several distinct upper floor bodies can still share a single façade.
  const upperTpl = runs.length > 2 ? `${pfx}upper_floor` : undefined;
  if (upperTpl) {
    lines.push(`template ${upperTpl}(level) {`);
    const id = `${pfx}f{level}`;
    emitShell(id, 'Level {level} Floorplate', round2(upperH - 0.14), 1);
    emitWindows(id, false);
    lines.push('}', '');
  }

  for (const { start: s, end } of runs) {
    const isGround = s === 1;
    const repeat = end > s;
    const number = repeat ? '{level}' : String(s);
    const elev = repeat
      ? `${fmt(groundH)}m + (level - 2) * ${fmt(upperH)}m`
      : `${fmt(isGround ? 0 : groundH + (s - 2) * upperH)}m`;
    const flH = isGround ? groundH : upperH;
    const wallH = round2(flH - 0.14);
    const floorTitle = isGround
      ? typology === 'retail' || typology === 'transit'
        ? 'Ground Concourse & Retail'
        : 'Ground Floor'
      : `Level ${number}`;
    const osmLvl = s - 1;
    const flKey = `${pfx}f${number}`;
    if (repeat) lines.push(`for level in ${s}..${end} {`);
    const floorStart = lines.length;
    lines.push(
      `floor ${repeat ? `"${flKey}"` : flKey} "${floorTitle}" building ${bKey} elevation ${elev} height ${fmt(flH)}m code "${number}" {`,
    );
    if (upperTpl && !isGround) {
      lines.push(`  use ${upperTpl}(${repeat ? 'level' : s})`);
    } else {
      emitShell(flKey, isGround ? `${esc(buildingName)} · Main Hall` : `Level ${number} Floorplate`, wallH, osmLvl);
      emitWindows(flKey, isGround);
    }

    // Street entrances on ground floor (with SIT wheelchair & access tags)
    if (isGround) {
      entrances.forEach((ent, idx) => {
        const wcClause = ent.wheelchair ? ` wheelchair ${ent.wheelchair}` : '';
        const accClause = ent.access ? ` access "${esc(ent.access)}"` : '';
        lines.push(
          `  door ${pfx}d_ent_${idx} "${esc(ent.name)}" on ${flKey}_e${ent.edgeIndex} at ${fmt(ent.offset)}m width ${fmt(ent.width)}m height ${fmt(ent.height)}m type ${ent.doorType}${wcClause}${accClause}`,
        );
      });
    }

    // Real OSM indoor rooms on this level (if mapped!)
    const osmRooms = indoorRoomsByLevel.get(osmLvl) ?? [];
    osmRooms.forEach((ir, idx) => {
      const rKey = `${flKey}_ir_${idx}`;
      const spanKeys = ir.spanLevels
        .map(l => (l < 0 ? `${pfx}b${Math.abs(l)}` : `${pfx}f${l + 1}`))
        .filter(k => mainFloorIds.includes(k));
      const spansClause = spanKeys.length > 1 ? ` spans [${spanKeys.join(', ')}]` : '';
      lines.push(
        `  room ${rKey} "${esc(ir.name)}" polygon ${polyStr(ir.ring)} material ${ir.mat} color "#dfd9cc" independent${spansClause}`,
      );
    });

    // Real OSM indoor partition walls (`indoor=wall`) on this level
    const osmWalls = indoorWallsByLevel.get(osmLvl) ?? [];
    osmWalls.forEach((path, idx) => {
      lines.push(
        `  wall ${flKey}_iw_${idx} ${polyStr(path)} thickness 0.16m height ${fmt(round2(wallH - 0.1))}m material plaster color "#e6e2d8"`,
      );
    });

    // Real OSM indoor POIs/shops on this level
    const lvlPois = poisByLevel.get(osmLvl) ?? [];
    lvlPois.forEach((poi, idx) => {
      lines.push(
        `  object poi ${flKey}_poi_${idx} "${esc(poi.name)}" at (${fmt(poi.pos[0])}, ${fmt(poi.pos[1])}) symbol ${poi.symbol}`,
      );
    });

    // Synthesized architectural interior (columns, ceiling lights, ground-floor lobby reception & lounge)
    if (!osmRooms.length) {
      const mountH = round2(Math.max(2.4, flH - 0.35));
      if (useIntTpl) {
        lines.push(`  use ${intTpl}("${flKey}", ${fmt(wallH)}m, ${fmt(mountH)}m)`);
      } else emitInterior(flKey, `${fmt(wallH)}m`, `${fmt(mountH)}m`);
      if (isGround && entrances[0]) {
        const me = entrances[0];
        const rad = (me.edgeAngleDeg * Math.PI) / 180;
        // Local +Y inward vector = (-sin(rad), cos(rad))
        const inX = -Math.sin(rad),
          inY = Math.cos(rad);
        const deskPt: Point = [round2(me.worldPos[0] + inX * 4.5), round2(me.worldPos[1] + inY * 4.5)];
        if (insideMain(deskPt) && wallClearance(deskPt) >= 2.0 && distance(deskPt, corePt) >= 3.0) {
          lines.push(
            `  fixture counter ${flKey}_reception "Lobby Reception" at (${fmt(deskPt[0])}, ${fmt(deskPt[1])}) size 3.4m x 1.0m height 1.05m rotation ${fmt(me.edgeAngleDeg)} color "#4f463d"`,
          );
          const sofaPt: Point = [round2(deskPt[0] + inX * 3.4), round2(deskPt[1] + inY * 3.4)];
          if (insideMain(sofaPt) && wallClearance(sofaPt) >= 2.0 && distance(sofaPt, corePt) >= 2.8) {
            lines.push(
              `  fixture sofa ${flKey}_lounge "Waiting Lounge" at (${fmt(sofaPt[0])}, ${fmt(sofaPt[1])}) size 2.8m x 1.05m height 0.82m rotation ${fmt(me.edgeAngleDeg)} color "#5b6570"`,
            );
          }
        }
      }
    }

    if (isGround && !osmUnderground) emitCore();
    lines.push('}');
    if (repeat) {
      for (let i = floorStart; i < lines.length; i++) lines[i] = `  ${lines[i]}`;
      lines.push('}');
    }
    lines.push('');
  }

  // Synthesize roofscape from OSM `roof:shape` + `roof:material` + `roof:colour` + `roof:direction` + part caps.
  // Guard concave U/L/courtyard footprints from stretching a single bbox ridge across an open courtyard!
  const topFloorKey = `${pfx}f${storeys}`;
  const rawRoofRing = offsetPolygon(ring, 0.35);
  const roofRing = hasSelfIntersection(rawRoofRing) ? ring : rawRoofRing;
  const rMatClause = mats.roofMat ? ` material ${mats.roofMat}` : '';
  const xs = ring.map(p => p[0]);
  const ys = ring.map(p => p[1]);
  const bboxArea = Math.max(1, (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)));
  const solidity = mainArea / bboxArea;
  const canSingleRidge = solidity >= 0.72 && ring.length <= 10 && holes.length === 0;
  lines.push(`# Synthesized roofscape (OSM roof:shape = "${roofShape}")`);
  lines.push(`roof on ${bKey} floor ${topFloorKey} color "${mats.roofColor}" {`);
  const mansardInner = roofShape === 'mansard' ? offsetPolygon(ring, -2.2) : [];
  const effectiveRoofShape =
    !canSingleRidge && (roofShape === 'gabled' || roofShape === 'hipped' || roofShape === 'mansard')
      ? 'flat'
      : roofShape === 'mansard' && hasSelfIntersection(mansardInner)
        ? 'hipped'
        : roofShape;
  if (effectiveRoofShape === 'gabled' || effectiveRoofShape === 'hipped') {
    const [r1, r2] = computeRoofRidge(roofRing, effectiveRoofShape === 'gabled' ? 0.04 : 0.24);
    lines.push(
      `  section polygon ${polyStr(roofRing)} ridge (${fmt(r1[0])}, ${fmt(r1[1])}) (${fmt(r2[0])}, ${fmt(r2[1])}) eave ${fmt(mainRoofZ + 0.05)}m peak ${fmt(round2(mainRoofZ + roofRise))}m${rMatClause}`,
    );
  } else if (effectiveRoofShape === 'skillion') {
    lines.push(
      `  skillion polygon ${polyStr(roofRing)} direction ${fmt(roofDir)} eave ${fmt(mainRoofZ + 0.05)}m peak ${fmt(round2(mainRoofZ + roofRise))}m${rMatClause}`,
    );
  } else if (effectiveRoofShape === 'dome') {
    lines.push(
      `  dome polygon ${polyStr(roofRing)} eave ${fmt(mainRoofZ + 0.05)}m peak ${fmt(round2(mainRoofZ + roofRise))}m${rMatClause}`,
    );
  } else if (effectiveRoofShape === 'onion') {
    const c = centroid(roofRing);
    const rad = round2(Math.max(1.2, ...roofRing.map(p => distance(p, c))) * 0.72);
    lines.push(
      `  onion at (${fmt(c[0])}, ${fmt(c[1])}) radius ${fmt(rad)}m eave ${fmt(mainRoofZ + 0.05)}m peak ${fmt(round2(mainRoofZ + roofRise))}m${rMatClause}`,
    );
  } else if (effectiveRoofShape === 'pyramidal') {
    const c = centroid(roofRing);
    lines.push(
      `  section polygon ${polyStr(roofRing)} apex (${fmt(c[0])}, ${fmt(c[1])}) eave ${fmt(mainRoofZ + 0.05)}m peak ${fmt(round2(mainRoofZ + roofRise))}m${rMatClause}`,
    );
  } else if (effectiveRoofShape === 'mansard') {
    const inner = mansardInner;
    const topZ = round2(mainRoofZ + Math.max(2.6, roofRise));
    for (let i = 0; i < roofRing.length; i++) {
      const n = (i + 1) % roofRing.length;
      lines.push(
        `  section polygon (${fmt(roofRing[i][0])}, ${fmt(roofRing[i][1])}) (${fmt(roofRing[n][0])}, ${fmt(roofRing[n][1])}) (${fmt(inner[n][0])}, ${fmt(inner[n][1])}) (${fmt(inner[i][0])}, ${fmt(inner[i][1])}) ridge (${fmt(inner[i][0])}, ${fmt(inner[i][1])}) (${fmt(inner[n][0])}, ${fmt(inner[n][1])}) eave ${fmt(mainRoofZ + 0.05)}m peak ${fmt(topZ)}m${rMatClause}`,
      );
    }
    lines.push(`  deck polygon ${polyStr(inner)} eave ${fmt(topZ)}m material zinc color "#868d91"`);
  } else {
    lines.push(
      `  deck polygon ${polyStr(roofRing)} eave ${fmt(mainRoofZ + 0.05)}m${rMatClause} color "${mats.roofColor}"`,
    );
  }
  for (const mp of massingParts) {
    const rawCap = offsetPolygon(mp.ring, 0.2);
    const capRing = hasSelfIntersection(rawCap) ? mp.ring : rawCap;
    const pMat = mp.roofMat ? ` material ${mp.roofMat}` : '';
    if (mp.roofShape === 'dome') {
      lines.push(
        `  dome polygon ${polyStr(capRing)} eave ${fmt(mp.topZ + 0.05)}m peak ${fmt(round2(mp.topZ + mp.roofRise))}m${pMat} color "${mp.roofColor}"`,
      );
    } else if (mp.roofShape === 'onion') {
      const c = centroid(capRing);
      const rad = round2(Math.max(0.8, ...capRing.map(p => distance(p, c))) * 0.72);
      lines.push(
        `  onion at (${fmt(c[0])}, ${fmt(c[1])}) radius ${fmt(rad)}m eave ${fmt(mp.topZ + 0.05)}m peak ${fmt(round2(mp.topZ + mp.roofRise))}m${pMat} color "${mp.roofColor}"`,
      );
    } else if (mp.roofShape === 'skillion') {
      lines.push(
        `  skillion polygon ${polyStr(capRing)} direction ${fmt(mp.roofDir)} eave ${fmt(mp.topZ + 0.05)}m peak ${fmt(round2(mp.topZ + mp.roofRise))}m${pMat} color "${mp.roofColor}"`,
      );
    } else if (mp.roofShape === 'pyramidal') {
      const c = centroid(capRing);
      lines.push(
        `  section polygon ${polyStr(capRing)} apex (${fmt(c[0])}, ${fmt(c[1])}) eave ${fmt(mp.topZ + 0.05)}m peak ${fmt(round2(mp.topZ + mp.roofRise))}m${pMat} color "${mp.roofColor}"`,
      );
    } else if (mp.roofShape === 'gabled' || mp.roofShape === 'hipped') {
      const [r1, r2] = computeRoofRidge(capRing, mp.roofShape === 'gabled' ? 0.04 : 0.24);
      lines.push(
        `  section polygon ${polyStr(capRing)} ridge (${fmt(r1[0])}, ${fmt(r1[1])}) (${fmt(r2[0])}, ${fmt(r2[1])}) eave ${fmt(mp.topZ + 0.05)}m peak ${fmt(round2(mp.topZ + mp.roofRise))}m${pMat} color "${mp.roofColor}"`,
      );
    } else {
      lines.push(`  deck polygon ${polyStr(capRing)} eave ${fmt(mp.topZ + 0.05)}m${pMat} color "${mp.roofColor}"`);
    }
  }
  lines.push(`}`);
  lines.push('');

  // Outdoor site: tight footprint-hugging apron (never covers neighboring streets or adjacent buildings),
  // plus main entrance canopy & illuminated sign (for commercial/retail/transit/public)
  const rawApron = offsetPolygon(ring, 1.5);
  const siteParcel: Point[] = !hasSelfIntersection(rawApron) && rawApron.length >= 3 ? rawApron : ring;
  const mainEnt = entrances[0];
  lines.push(`site {`);
  lines.push(
    `  room ${parcelId} "${esc(buildingName)} Parcel" polygon ${polyStr(siteParcel)} kind parcel material paving color "#b9b6ae" independent`,
  );
  if (
    mainEnt &&
    mainEnt.doorType !== 'arch' &&
    (typology === 'retail' || typology === 'commercial' || typology === 'transit' || typology === 'public')
  ) {
    const canopyW = round2(Math.min(edgeLen(mainEnt.edgeIndex) - 0.8, Math.max(mainEnt.width + 2.6, 7.0)));
    const canopyD = 2.8;
    const canopyBase = round2(Math.min(groundH - 0.3, mainEnt.height + 0.25));
    const rad = (mainEnt.edgeAngleDeg * Math.PI) / 180;
    // Local -Y outward unit vector = (sin(rad), -cos(rad))
    const outX = Math.sin(rad);
    const outY = -Math.cos(rad);
    lines.push(
      `  fixture canopy ${pfx}main_canopy "Main Entrance Canopy" at (${fmt(mainEnt.worldPos[0])}, ${fmt(mainEnt.worldPos[1])}) size ${fmt(canopyW)}m x ${canopyD}m height 0.38m base ${fmt(canopyBase)}m rotation ${fmt(mainEnt.edgeAngleDeg)} color "#2f2c28"`,
    );
    if (buildingName.length <= 24) {
      const signX = round2(mainEnt.worldPos[0] + outX * (canopyD - 0.32));
      const signY = round2(mainEnt.worldPos[1] + outY * (canopyD - 0.32));
      const signW = round2(Math.min(canopyW * 0.72, Math.max(3.4, buildingName.length * 0.65)));
      lines.push(
        `  fixture sign ${pfx}main_sign "${esc(buildingName.toUpperCase())}" at (${fmt(signX)}, ${fmt(signY)}) size ${fmt(signW)}m x 0.18m height 0.78m base ${fmt(round2(canopyBase + 0.42))}m rotation ${fmt(mainEnt.edgeAngleDeg)} color "#f7f5ef"`,
      );
    }
  }
  lines.push(`}`);
  lines.push('');

  // Connect outdoor site to ground floor via explicit street portals
  entrances.forEach((_ent, idx) => {
    lines.push(`portal ${parcelId} <-> ${pfx}f1_hall via ${pfx}d_ent_${idx} attests confirmed`);
  });
  lines.push('');

  const fragment = `${lines.join('\n')}\n`;
  const dsl = isAppend ? `${input.appendTo!.existingDsl.trimEnd()}\n\n${fragment}` : fragment;
  const compiled = compileDsl(dsl, input.projectId ? { projectId: input.projectId } : undefined);

  return {
    dsl,
    origin,
    focusCenter,
    buildingName,
    appended: isAppend,
    summary: {
      source: osmBuilding ? 'osm+basemap' : 'basemap',
      storeys,
      underground: osmUnderground,
      partCount: massingParts.length,
      entranceCount: entrances.length,
      indoorRoomCount: totalIndoorRooms,
      roofShape,
      typology,
    },
    compiled,
  };
}
