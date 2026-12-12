import polygonClipping from 'polygon-clipping';
import { wallFootprints, wallSpan } from '../map/wallJoins';
import { barrierEnds, closeRing, distance, footprint, objectArea, openRing } from '../model/geometry';
import {
  isArea,
  type Barrier,
  type Floor,
  type Point,
  type ProjectDocument,
  type Ring,
  type SiteObject,
} from '../model/types';
import { describeProject } from './analyze';

export interface ArchitecturalExportOptions {
  /** Floor ID to export; defaults to the project's initial/lowest floor. */
  floorId?: string | null;
  /** Render all floors side-by-side on one sheet (SVG only). */
  allFloors?: boolean;
  /** Dimension display units: 'mm' (architectural standard) or 'm'. Default 'm'. */
  dimensionUnits?: 'm' | 'mm';
  /** Target SVG width in px (default 1400). */
  width?: number;
  /** Show subtle 1 m background grid (default true). */
  showGrid?: boolean;
  /** Show automatic exterior dimension chains (default true). */
  showDimensions?: boolean;
  /** Show architectural title block and north arrow (default true). */
  showTitleBlock?: boolean;
  /** Optional author / firm label for the title block. */
  drawnBy?: string;
  /** Optional ISO date string for the title block. */
  date?: string;
}

const MATERIAL_FILL: Record<string, string> = {
  oak: '#f5efe4',
  timber: '#f3e8d7',
  tile: '#edf2f5',
  terrazzo: '#f0f1f3',
  carpet: '#eef2ec',
  stone: '#eaecef',
  brick: '#f4ebe6',
  plaster: '#f7f7f6',
  grass: '#e6f1e3',
  paving: '#eceef0',
  wallpaper: '#f5f2f7',
};

const esc = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

const fmtDim = (metres: number, units: 'm' | 'mm') =>
  units === 'mm' ? `${Math.round(metres * 1000)}` : `${metres.toFixed(2)} m`;

export interface OpeningCut {
  obj: SiteObject;
  start: number;
  end: number;
  offset: number;
}

export function barrierGeometry(doc: ProjectDocument, b: Barrier) {
  const [a, z] = barrierEnds(doc, b);
  const len = distance(a, z);
  const ux = len > 1e-6 ? (z[0] - a[0]) / len : 1;
  const uy = len > 1e-6 ? (z[1] - a[1]) / len : 0;
  // Left-hand normal in Y-up frame
  const nx = -uy;
  const ny = ux;
  return { a, z, len, ux, uy, nx, ny };
}

export function cutsForBarrier(doc: ProjectDocument, barrierId: string, len: number): OpeningCut[] {
  return doc.objects
    .filter(o => o.barrierId === barrierId && (o.kind === 'door' || o.kind === 'window' || o.kind === 'gate'))
    .map(obj => {
      const offset = obj.offset ?? len / 2;
      return {
        obj,
        offset,
        start: Math.max(0, offset - obj.width / 2),
        end: Math.min(len, offset + obj.width / 2),
      };
    })
    .sort((a, b) => a.start - b.start);
}

/** Break a barrier into solid spans between door/window openings. */
export function solidSpans(len: number, cuts: OpeningCut[]): [number, number][] {
  const spans: [number, number][] = [];
  let cursor = 0;
  for (const c of cuts) {
    if (c.start > cursor + 1e-4) spans.push([cursor, c.start]);
    cursor = Math.max(cursor, c.end);
  }
  if (len > cursor + 1e-4) spans.push([cursor, len]);
  return spans;
}

/** Build seamless mitered, unioned architectural wall poché polygons (outer ring + holes) per barrier kind,
 *  eliminating jagged butt-end overlaps and internal segment seams on curved towers and oblique corners. */
export function wallPochePolygons(
  doc: ProjectDocument,
  floorBarriers: Barrier[],
): { walls: Ring[][]; fences: Ring[][] } {
  const footprints = wallFootprints({ ...doc, barriers: floorBarriers });
  const wallPieces: [Ring][] = [];
  const fencePieces: [Ring][] = [];

  for (const b of floorBarriers) {
    const fp = footprints.get(b.id);
    if (!fp) continue;
    const { a, len, ux, uy } = barrierGeometry(doc, b);
    if (len < 1e-4) continue;
    const cuts = cutsForBarrier(doc, b.id, len);
    const spans = solidSpans(len, cuts);
    const target = b.kind === 'fence' ? fencePieces : wallPieces;
    for (const [s0, s1] of spans) {
      const ring = wallSpan(fp, a, [ux, uy], s0 < 1e-4 ? null : s0, s1 > len - 1e-4 ? null : s1);
      if (ring.length >= 3) target.push([closeRing(ring)]);
    }
  }

  const merge = (pieces: [Ring][]): Ring[][] => {
    if (!pieces.length) return [];
    if (pieces.length === 1) return pieces;
    try {
      const [first, ...rest] = pieces;
      return polygonClipping.union(first, ...rest) as unknown as Ring[][];
    } catch {
      return pieces;
    }
  };

  return { walls: merge(wallPieces), fences: merge(fencePieces) };
}

export function uniqueSorted(values: number[], tol = 0.05): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    if (!out.length || v - out[out.length - 1] > tol) out.push(v);
  }
  return out;
}

export function floorBounds(doc: ProjectDocument, floorId: string | null) {
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const add = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  };
  for (const b of doc.barriers) {
    if (b.floorId !== floorId) continue;
    const [a, z] = barrierEnds(doc, b);
    const pad = b.thickness / 2;
    add(a[0] - pad, a[1] - pad);
    add(a[0] + pad, a[1] + pad);
    add(z[0] - pad, z[1] - pad);
    add(z[0] + pad, z[1] + pad);
  }
  for (const o of doc.objects) {
    if (o.floorId !== floorId || o.barrierId) continue;
    for (const r of footprint(o)) for (const [x, y] of r) add(x, y);
  }
  if (!Number.isFinite(minX)) return { minX: 0, minY: 0, maxX: 10, maxY: 8 };
  return { minX, minY, maxX, maxY };
}

export function chooseFloor(doc: ProjectDocument, floorId?: string | null): Floor | null {
  if (floorId === null) return null;
  if (floorId !== undefined) return doc.floors.find(f => f.id === floorId) ?? doc.floors[0] ?? null;
  if (doc.initialFloorId) {
    const found = doc.floors.find(f => f.id === doc.initialFloorId);
    if (found) return found;
  }
  const sorted = [...doc.floors].sort((a, b) => a.elevation - b.elevation);
  return sorted.find(f => f.elevation >= 0) ?? sorted[0] ?? null;
}

function renderFloorGroup(
  doc: ProjectDocument,
  floor: Floor | null,
  viewport: { x: number; y: number; width: number; height: number },
  scale: number,
  options: Required<Pick<ArchitecturalExportOptions, 'dimensionUnits' | 'showGrid' | 'showDimensions'>>,
): string {
  const floorId = floor ? floor.id : null;
  const bounds = floorBounds(doc, floorId);
  const planW = Math.max(1, bounds.maxX - bounds.minX);
  const planH = Math.max(1, bounds.maxY - bounds.minY);
  const originX = viewport.x + (viewport.width - planW * scale) / 2 - bounds.minX * scale;
  const originY = viewport.y + (viewport.height - planH * scale) / 2 + bounds.maxY * scale;

  const X = (wx: number) => (originX + wx * scale).toFixed(2);
  const Y = (wy: number) => (originY - wy * scale).toFixed(2);
  const L = (m: number) => (m * scale).toFixed(2);

  const parts: string[] = [];

  // 1. Subtle 1 m drafting grid (clamped to plan bounds)
  if (options.showGrid) {
    const gx0 = Math.floor(bounds.minX);
    const gx1 = Math.ceil(bounds.maxX);
    const gy0 = Math.floor(bounds.minY);
    const gy1 = Math.ceil(bounds.maxY);
    const gridLines: string[] = [];
    for (let x = gx0; x <= gx1; x++) {
      gridLines.push(`<line x1="${X(x)}" y1="${Y(gy0)}" x2="${X(x)}" y2="${Y(gy1)}"/>`);
    }
    for (let y = gy0; y <= gy1; y++) {
      gridLines.push(`<line x1="${X(gx0)}" y1="${Y(y)}" x2="${X(gx1)}" y2="${Y(y)}"/>`);
    }
    parts.push(`<g stroke="#eceef2" stroke-width="0.6">${gridLines.join('')}</g>`);
  }

  // 2. Room fills
  const floorObjects = doc.objects.filter(o => o.floorId === floorId);
  const areaObjs = floorObjects.filter(o => isArea(o.kind));
  const roomPaths: string[] = [];
  for (const o of areaObjs) {
    const rings = o.rings ?? footprint(o);
    if (!rings.length) continue;
    const d = rings
      .map(
        r =>
          `M ${openRing(r)
            .map(([x, y]) => `${X(x)} ${Y(y)}`)
            .join(' L ')} Z`,
      )
      .join(' ');
    const fill = o.color ?? (o.material ? MATERIAL_FILL[o.material] : undefined) ?? '#f6f7f9';
    roomPaths.push(`<path d="${d}" fill="${esc(fill)}" fill-rule="evenodd" stroke="none"/>`);
  }
  if (roomPaths.length) parts.push(`<g class="rooms">${roomPaths.join('')}</g>`);

  // 3. Fixtures & furniture (under walls/labels)
  const furnParts: string[] = [];
  for (const o of floorObjects) {
    if (isArea(o.kind) || o.kind === 'door' || o.kind === 'window' || o.kind === 'gate') continue;
    const cx = Number(X(o.position[0]));
    const cy = Number(Y(o.position[1]));
    const w = o.width * scale;
    const d = o.depth * scale;
    const rot = -(o.rotation ?? 0); // SVG rotates clockwise; Kerros rotation is CCW

    if (o.kind === 'stairs') {
      const treads = Math.max(6, Math.round(Math.max(o.width, o.depth) / 0.28));
      const lines: string[] = [];
      if (o.stairModel === 'spiral') {
        const r = Math.min(w, d) / 2;
        const core = Math.max(2.2, r * 0.18);
        lines.push(`<circle cx="0" cy="0" r="${r.toFixed(2)}" fill="#fafaf8" stroke="#3a4046" stroke-width="1.2"/>`);
        const steps = 12;
        for (let i = 0; i < steps; i++) {
          const ang = (i * Math.PI * 2) / steps;
          lines.push(
            `<line x1="${(Math.cos(ang) * core).toFixed(2)}" y1="${(Math.sin(ang) * core).toFixed(2)}" x2="${(Math.cos(ang) * r).toFixed(2)}" y2="${(Math.sin(ang) * r).toFixed(2)}" stroke="#6c737c" stroke-width="0.7"/>`,
          );
        }
        lines.push(
          `<circle cx="0" cy="0" r="${core.toFixed(2)}" fill="#3a4046"/>`,
          `<path d="M ${(r * 0.62).toFixed(2)} 0 A ${(r * 0.62).toFixed(2)} ${(r * 0.62).toFixed(2)} 0 1 1 0 ${(-r * 0.62).toFixed(2)}" fill="none" stroke="#262b30" stroke-width="1"/>`,
        );
      } else {
        lines.push(
          `<rect x="${(-w / 2).toFixed(2)}" y="${(-d / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${d.toFixed(2)}" fill="#fafaf8" stroke="#3a4046" stroke-width="1.2"/>`,
        );
        if (o.stairModel === 'switchback') {
          const half = Math.max(4, Math.floor(treads / 2));
          const landingH = d * 0.26;
          const flightH = d - landingH;
          lines.push(
            `<line x1="0" y1="${(-d / 2 + landingH).toFixed(2)}" x2="0" y2="${(d / 2).toFixed(2)}" stroke="#3a4046" stroke-width="1.2"/>`,
          );
          for (let i = 0; i <= half; i++) {
            const yy = -d / 2 + landingH + (flightH * i) / half;
            lines.push(
              `<line x1="${(-w / 2).toFixed(2)}" y1="${yy.toFixed(2)}" x2="${(w / 2).toFixed(2)}" y2="${yy.toFixed(2)}" stroke="#6c737c" stroke-width="0.7"/>`,
            );
          }
          // UP direction arrow
          lines.push(
            `<path d="M ${(-w / 4).toFixed(2)} ${(d * 0.36).toFixed(2)} L ${(-w / 4).toFixed(2)} ${(-d * 0.32).toFixed(2)} L ${(w / 4).toFixed(2)} ${(-d * 0.32).toFixed(2)} L ${(w / 4).toFixed(2)} ${(d * 0.28).toFixed(2)}" fill="none" stroke="#262b30" stroke-width="1"/>`,
            `<polyline points="${(w / 4 - 4).toFixed(2)},${(d * 0.28 - 5).toFixed(2)} ${(w / 4).toFixed(2)},${(d * 0.28).toFixed(2)} ${(w / 4 + 4).toFixed(2)},${(d * 0.28 - 5).toFixed(2)}" fill="none" stroke="#262b30" stroke-width="1"/>`,
          );
        } else {
          for (let i = 1; i < treads; i++) {
            const yy = -d / 2 + (d * i) / treads;
            lines.push(
              `<line x1="${(-w / 2).toFixed(2)}" y1="${yy.toFixed(2)}" x2="${(w / 2).toFixed(2)}" y2="${yy.toFixed(2)}" stroke="#6c737c" stroke-width="0.7"/>`,
            );
          }
          lines.push(
            `<line x1="0" y1="${(d * 0.38).toFixed(2)}" x2="0" y2="${(-d * 0.38).toFixed(2)}" stroke="#262b30" stroke-width="1"/>`,
            `<polyline points="-4,${(-d * 0.38 + 6).toFixed(2)} 0,${(-d * 0.38).toFixed(2)} 4,${(-d * 0.38 + 6).toFixed(2)}" fill="none" stroke="#262b30" stroke-width="1"/>`,
          );
        }
      }
      furnParts.push(
        `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)}) rotate(${rot})">${lines.join('')}</g>`,
      );
    } else if (o.kind === 'elevator') {
      furnParts.push(
        `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)}) rotate(${rot})">` +
          `<rect x="${(-w / 2).toFixed(2)}" y="${(-d / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${d.toFixed(2)}" fill="#f2f4f7" stroke="#262b30" stroke-width="1.3"/>` +
          `<line x1="${(-w / 2).toFixed(2)}" y1="${(-d / 2).toFixed(2)}" x2="${(w / 2).toFixed(2)}" y2="${(d / 2).toFixed(2)}" stroke="#8d95a0" stroke-width="0.8"/>` +
          `<line x1="${(w / 2).toFixed(2)}" y1="${(-d / 2).toFixed(2)}" x2="${(-w / 2).toFixed(2)}" y2="${(d / 2).toFixed(2)}" stroke="#8d95a0" stroke-width="0.8"/>` +
          `<text x="0" y="3.5" text-anchor="middle" font-size="9" font-weight="600" fill="#262b30">LIFT</text>` +
          `</g>`,
      );
    } else if (o.kind === 'camera') {
      const fov = ((o.coverageAngle ?? 70) * Math.PI) / 180;
      const r = Math.min(o.coverageRange ?? 8, 5) * scale;
      const x1 = (Math.cos(-fov / 2) * r).toFixed(2);
      const y1 = (Math.sin(-fov / 2) * r).toFixed(2);
      const x2 = (Math.cos(fov / 2) * r).toFixed(2);
      const y2 = (Math.sin(fov / 2) * r).toFixed(2);
      furnParts.push(
        `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)}) rotate(${rot})">` +
          `<path d="M 0 0 L ${x1} ${y1} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${x2} ${y2} Z" fill="#6259e8" fill-opacity="0.08" stroke="#6259e8" stroke-width="0.7" stroke-dasharray="3 3"/>` +
          `<circle cx="0" cy="0" r="3.5" fill="#6259e8"/>` +
          `</g>`,
      );
    } else if (o.model === 'tree') {
      const r = Math.min(w, d) / 2;
      furnParts.push(
        `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)})">` +
          `<circle cx="0" cy="0" r="${r.toFixed(2)}" fill="#dbe9d4" fill-opacity="0.7" stroke="#5b7a52" stroke-width="0.9"/>` +
          `<circle cx="0" cy="0" r="${Math.max(1.8, r * 0.16).toFixed(2)}" fill="#6b553b"/>` +
          `</g>`,
      );
    } else {
      // Furniture / fixtures architectural symbols
      const inner: string[] = [
        `<rect x="${(-w / 2).toFixed(2)}" y="${(-d / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${d.toFixed(2)}" rx="2" fill="#ffffff" fill-opacity="0.75" stroke="#808892" stroke-width="0.9"/>`,
      ];
      if (o.model === 'bed') {
        const ph = Math.min(d * 0.24, 14);
        const pw = w * 0.42;
        inner.push(
          `<rect x="${(-w / 2 + 3).toFixed(2)}" y="${(-d / 2 + 3).toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" rx="2" fill="none" stroke="#9aa1ab" stroke-width="0.8"/>`,
          `<rect x="${(w / 2 - pw - 3).toFixed(2)}" y="${(-d / 2 + 3).toFixed(2)}" width="${pw.toFixed(2)}" height="${ph.toFixed(2)}" rx="2" fill="none" stroke="#9aa1ab" stroke-width="0.8"/>`,
          `<line x1="${(-w / 2).toFixed(2)}" y1="${(-d / 2 + ph + 8).toFixed(2)}" x2="${(w / 2).toFixed(2)}" y2="${(-d / 2 + ph + 8).toFixed(2)}" stroke="#9aa1ab" stroke-width="0.8"/>`,
        );
      } else if (o.model === 'sofa') {
        const back = Math.min(d * 0.28, 12);
        inner.push(
          `<rect x="${(-w / 2).toFixed(2)}" y="${(-d / 2).toFixed(2)}" width="${w.toFixed(2)}" height="${back.toFixed(2)}" fill="#e8ebef" stroke="#808892" stroke-width="0.8"/>`,
        );
      } else if (o.model === 'shower') {
        inner.push(
          `<line x1="${(-w / 2).toFixed(2)}" y1="${(-d / 2).toFixed(2)}" x2="${(w / 2).toFixed(2)}" y2="${(d / 2).toFixed(2)}" stroke="#b0b7c0" stroke-width="0.7"/>`,
          `<line x1="${(w / 2).toFixed(2)}" y1="${(-d / 2).toFixed(2)}" x2="${(-w / 2).toFixed(2)}" y2="${(d / 2).toFixed(2)}" stroke="#b0b7c0" stroke-width="0.7"/>`,
          `<circle cx="0" cy="0" r="2.5" fill="none" stroke="#808892" stroke-width="0.8"/>`,
        );
      } else if (o.model === 'sauna') {
        for (let i = 1; i <= 3; i++) {
          const xx = -w / 2 + (w * i) / 4;
          inner.push(
            `<line x1="${xx.toFixed(2)}" y1="${(-d / 2).toFixed(2)}" x2="${xx.toFixed(2)}" y2="${(d / 2).toFixed(2)}" stroke="#a48863" stroke-width="0.8"/>`,
          );
        }
      } else if (o.model === 'toilet') {
        inner.push(
          `<ellipse cx="0" cy="${(d * 0.1).toFixed(2)}" rx="${(w * 0.36).toFixed(2)}" ry="${(d * 0.32).toFixed(2)}" fill="none" stroke="#808892" stroke-width="0.8"/>`,
        );
      }
      furnParts.push(
        `<g transform="translate(${cx.toFixed(2)},${cy.toFixed(2)}) rotate(${rot})">${inner.join('')}</g>`,
      );
    }
  }
  if (furnParts.length) parts.push(`<g class="fixtures">${furnParts.join('')}</g>`);

  // 4. Virtual boundaries (dashed architectural passage line)
  const vbs = (doc.virtualBoundaries ?? []).filter(v => v.floorId === floorId);
  if (vbs.length) {
    const vbLines = vbs.map(v => {
      const [a, z] = barrierEnds(doc, v);
      return `<line x1="${X(a[0])}" y1="${Y(a[1])}" x2="${X(z[0])}" y2="${Y(z[1])}" stroke="#7f8896" stroke-width="1" stroke-dasharray="6 4"/>`;
    });
    parts.push(`<g class="virtual-boundaries">${vbLines.join('')}</g>`);
  }

  // 5. Walls with seamless mitered & unioned poché fill + architectural door/window symbols
  const floorBarriers = doc.barriers.filter(b => b.floorId === floorId);
  const wallPolys: string[] = [];
  const openingDrawings: string[] = [];
  const poche = wallPochePolygons(doc, floorBarriers);

  const emitPoche = (polys: Ring[][], fill: string) => {
    for (const rings of polys) {
      const d = rings
        .map(ring => {
          const pts = openRing(ring);
          if (pts.length < 3) return '';
          return `M ${pts.map(([x, y]) => `${X(x)} ${Y(y)}`).join(' L ')} Z`;
        })
        .filter(Boolean)
        .join(' ');
      if (d) {
        wallPolys.push(
          `<path d="${d}" fill="${fill}" fill-rule="evenodd" stroke="#14171a" stroke-width="0.6" stroke-linejoin="round" stroke-linecap="round"/>`,
        );
      }
    }
  };
  emitPoche(poche.fences, '#8c96a4');
  emitPoche(poche.walls, '#262b30');

  for (const b of floorBarriers) {
    const { a, len, ux, uy, nx, ny } = barrierGeometry(doc, b);
    if (len < 1e-4) continue;
    const cuts = cutsForBarrier(doc, b.id, len);
    const halfT = b.thickness / 2;

    // Draw openings inside the cutouts
    for (const cut of cuts) {
      const o = cut.obj;
      const pStart: Point = [a[0] + ux * cut.start, a[1] + uy * cut.start];
      const pEnd: Point = [a[0] + ux * cut.end, a[1] + uy * cut.end];

      if (o.kind === 'window') {
        const gOff = halfT * 0.35;
        const o1: Point = [pStart[0] + nx * halfT, pStart[1] + ny * halfT];
        const o2: Point = [pEnd[0] + nx * halfT, pEnd[1] + ny * halfT];
        const o3: Point = [pEnd[0] - nx * halfT, pEnd[1] - ny * halfT];
        const o4: Point = [pStart[0] - nx * halfT, pStart[1] - ny * halfT];
        const g1: Point = [pStart[0] + nx * gOff, pStart[1] + ny * gOff];
        const g2: Point = [pEnd[0] + nx * gOff, pEnd[1] + ny * gOff];
        const g3: Point = [pStart[0] - nx * gOff, pStart[1] - ny * gOff];
        const g4: Point = [pEnd[0] - nx * gOff, pEnd[1] - ny * gOff];
        openingDrawings.push(
          `<polygon points="${[o1, o2, o3, o4].map(([x, y]) => `${X(x)},${Y(y)}`).join(' ')}" fill="#ffffff" stroke="#262b30" stroke-width="0.8"/>`,
          `<line x1="${X(g1[0])}" y1="${Y(g1[1])}" x2="${X(g2[0])}" y2="${Y(g2[1])}" stroke="#3474b8" stroke-width="1"/>`,
          `<line x1="${X(g3[0])}" y1="${Y(g3[1])}" x2="${X(g4[0])}" y2="${Y(g4[1])}" stroke="#3474b8" stroke-width="1"/>`,
        );
      } else {
        // Door or gate
        const swingSign = o.doorSwing ?? 1;
        const hingeRight = o.doorHinge === 'right';
        // Draw jamb ticks
        const j1a: Point = [pStart[0] + nx * halfT, pStart[1] + ny * halfT];
        const j1b: Point = [pStart[0] - nx * halfT, pStart[1] - ny * halfT];
        const j2a: Point = [pEnd[0] + nx * halfT, pEnd[1] + ny * halfT];
        const j2b: Point = [pEnd[0] - nx * halfT, pEnd[1] - ny * halfT];
        openingDrawings.push(
          `<line x1="${X(j1a[0])}" y1="${Y(j1a[1])}" x2="${X(j1b[0])}" y2="${Y(j1b[1])}" stroke="#262b30" stroke-width="1.2"/>`,
          `<line x1="${X(j2a[0])}" y1="${Y(j2a[1])}" x2="${X(j2b[0])}" y2="${Y(j2b[1])}" stroke="#262b30" stroke-width="1.2"/>`,
        );

        if (o.doorType === 'sliding') {
          const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
          openingDrawings.push(
            `<line x1="${X(pStart[0] + nx * halfT * 0.4)}" y1="${Y(pStart[1] + ny * halfT * 0.4)}" x2="${X(mid[0] + nx * halfT * 0.4)}" y2="${Y(mid[1] + ny * halfT * 0.4)}" stroke="#262b30" stroke-width="2"/>`,
            `<line x1="${X(mid[0] - nx * halfT * 0.4)}" y1="${Y(mid[1] - ny * halfT * 0.4)}" x2="${X(pEnd[0] - nx * halfT * 0.4)}" y2="${Y(pEnd[1] - ny * halfT * 0.4)}" stroke="#262b30" stroke-width="2"/>`,
          );
        } else if (o.doorType === 'revolving') {
          const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
          const rM = Math.max(0.85, Math.min(o.width * 0.45, 1.45));
          const r = L(rM);
          openingDrawings.push(
            `<circle cx="${X(mid[0])}" cy="${Y(mid[1])}" r="${r}" fill="none" stroke="#262b30" stroke-width="1.4"/>`,
            `<line x1="${X(mid[0] - ux * rM)}" y1="${Y(mid[1] - uy * rM)}" x2="${X(mid[0] + ux * rM)}" y2="${Y(mid[1] + uy * rM)}" stroke="#262b30" stroke-width="1.1"/>`,
            `<line x1="${X(mid[0] - nx * rM)}" y1="${Y(mid[1] - ny * rM)}" x2="${X(mid[0] + nx * rM)}" y2="${Y(mid[1] + ny * rM)}" stroke="#262b30" stroke-width="1.1"/>`,
          );
        } else if (o.doorType === 'arch') {
          openingDrawings.push(
            `<line x1="${X(j1a[0])}" y1="${Y(j1a[1])}" x2="${X(j2a[0])}" y2="${Y(j2a[1])}" stroke="#6f7782" stroke-width="0.9" stroke-dasharray="3 2"/>`,
            `<line x1="${X(j1b[0])}" y1="${Y(j1b[1])}" x2="${X(j2b[0])}" y2="${Y(j2b[1])}" stroke="#6f7782" stroke-width="0.9" stroke-dasharray="3 2"/>`,
          );
        } else if (o.doorType === 'vestibule') {
          const depth = Math.max(1.2, Math.min(2.2, o.width * 0.28));
          const r1: Point = [pStart[0] - nx * swingSign * depth, pStart[1] - ny * swingSign * depth];
          const r2: Point = [pEnd[0] - nx * swingSign * depth, pEnd[1] - ny * swingSign * depth];
          openingDrawings.push(
            `<polyline points="${X(pStart[0])},${Y(pStart[1])} ${X(r1[0])},${Y(r1[1])} ${X(r2[0])},${Y(r2[1])} ${X(pEnd[0])},${Y(pEnd[1])}" fill="none" stroke="#262b30" stroke-width="1.4"/>`,
          );
        } else if (o.doorType === 'double' || o.doorType === 'storefront') {
          const leaf = o.doorType === 'storefront' ? Math.min(o.width / 2, 1.35) : o.width / 2;
          const r = L(leaf);
          const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
          const h1: Point = [mid[0] - ux * leaf, mid[1] - uy * leaf];
          const h2: Point = [mid[0] + ux * leaf, mid[1] + uy * leaf];
          const tip1: Point = [h1[0] + nx * swingSign * leaf, h1[1] + ny * swingSign * leaf];
          const tip2: Point = [h2[0] + nx * swingSign * leaf, h2[1] + ny * swingSign * leaf];
          const sweep1 = swingSign === 1 ? 0 : 1;
          const sweep2 = swingSign === 1 ? 1 : 0;
          openingDrawings.push(
            `<line x1="${X(h1[0])}" y1="${Y(h1[1])}" x2="${X(tip1[0])}" y2="${Y(tip1[1])}" stroke="#262b30" stroke-width="1.5"/>`,
            `<path d="M ${X(mid[0])} ${Y(mid[1])} A ${r} ${r} 0 0 ${sweep1} ${X(tip1[0])} ${Y(tip1[1])}" fill="none" stroke="#6f7782" stroke-width="0.9" stroke-dasharray="3 2"/>`,
            `<line x1="${X(h2[0])}" y1="${Y(h2[1])}" x2="${X(tip2[0])}" y2="${Y(tip2[1])}" stroke="#262b30" stroke-width="1.5"/>`,
            `<path d="M ${X(mid[0])} ${Y(mid[1])} A ${r} ${r} 0 0 ${sweep2} ${X(tip2[0])} ${Y(tip2[1])}" fill="none" stroke="#6f7782" stroke-width="0.9" stroke-dasharray="3 2"/>`,
          );
        } else {
          const leaf = o.width;
          const r = L(leaf);
          const hinge = hingeRight ? pEnd : pStart;
          const latch = hingeRight ? pStart : pEnd;
          const tip: Point = [hinge[0] + nx * swingSign * leaf, hinge[1] + ny * swingSign * leaf];
          // Determine SVG arc sweep flag from cross product in SVG (Y-down) coordinates
          const v1x = Number(X(latch[0])) - Number(X(hinge[0]));
          const v1y = Number(Y(latch[1])) - Number(Y(hinge[1]));
          const v2x = Number(X(tip[0])) - Number(X(hinge[0]));
          const v2y = Number(Y(tip[1])) - Number(Y(hinge[1]));
          const sweep = v1x * v2y - v1y * v2x > 0 ? 1 : 0;
          openingDrawings.push(
            `<line x1="${X(hinge[0])}" y1="${Y(hinge[1])}" x2="${X(tip[0])}" y2="${Y(tip[1])}" stroke="#262b30" stroke-width="1.6"/>`,
            `<path d="M ${X(latch[0])} ${Y(latch[1])} A ${r} ${r} 0 0 ${sweep} ${X(tip[0])} ${Y(tip[1])}" fill="none" stroke="#6f7782" stroke-width="0.9" stroke-dasharray="3 2"/>`,
          );
        }
      }
    }
  }
  if (wallPolys.length) parts.push(`<g class="walls">${wallPolys.join('')}</g>`);
  if (openingDrawings.length) parts.push(`<g class="openings">${openingDrawings.join('')}</g>`);

  // 6. Room labels (name + exact usable area m² + interior clear dimensions)
  const labels: string[] = [];
  for (const o of areaObjs) {
    const area = objectArea(o);
    const cx = Number(X(o.position[0]));
    const cy = Number(Y(o.position[1]));
    const showDims = o.width >= 1.8 && o.depth >= 1.8;
    labels.push(
      `<g class="room-label">` +
        `<text x="${cx.toFixed(1)}" y="${(cy - (showDims ? 6 : 2)).toFixed(1)}" text-anchor="middle" font-size="11.5" font-weight="600" fill="#1e2228">${esc(o.name)}</text>` +
        `<text x="${cx.toFixed(1)}" y="${(cy + (showDims ? 7 : 11)).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#525b66">${area.toFixed(1)} m²</text>` +
        (showDims
          ? `<text x="${cx.toFixed(1)}" y="${(cy + 19).toFixed(1)}" text-anchor="middle" font-size="8.5" fill="#7c8591">${o.width.toFixed(2)} × ${o.depth.toFixed(2)} m</text>`
          : '') +
        `</g>`,
    );
  }
  if (labels.length) parts.push(`<g class="labels">${labels.join('')}</g>`);

  // 7. Automatic exterior dimension chains (wall-axis sub-chains + overall chain)
  if (options.showDimensions && floorBarriers.length) {
    const dimParts: string[] = [];
    const xs: number[] = [];
    const ys: number[] = [];
    for (const b of floorBarriers) {
      const [a, z] = barrierEnds(doc, b);
      if (Math.abs(a[0] - z[0]) < 0.05) xs.push((a[0] + z[0]) / 2);
      if (Math.abs(a[1] - z[1]) < 0.05) ys.push((a[1] + z[1]) / 2);
    }
    const xStops = uniqueSorted(xs, 0.15);
    const yStops = uniqueSorted(ys, 0.15);
    const xMin = xStops[0] ?? bounds.minX;
    const xMax = xStops[xStops.length - 1] ?? bounds.maxX;
    const yMin = yStops[0] ?? bounds.minY;
    const yMax = yStops[yStops.length - 1] ?? bounds.maxY;

    const drawHChain = (stops: number[], yWorld: number, witnessFrom: number, labelAbove: boolean) => {
      if (stops.length < 2) return;
      const yPx = Number(Y(yWorld));
      const wFrom = Number(Y(witnessFrom));
      dimParts.push(
        `<line x1="${X(stops[0])}" y1="${yPx.toFixed(1)}" x2="${X(stops[stops.length - 1])}" y2="${yPx.toFixed(1)}" stroke="#4a5360" stroke-width="0.8"/>`,
      );
      for (const s of stops) {
        const xPx = Number(X(s));
        dimParts.push(
          `<line x1="${xPx.toFixed(1)}" y1="${wFrom.toFixed(1)}" x2="${xPx.toFixed(1)}" y2="${(yPx + (labelAbove ? -5 : 5)).toFixed(1)}" stroke="#adb5bf" stroke-width="0.6"/>`,
          `<line x1="${(xPx - 3.5).toFixed(1)}" y1="${(yPx + 3.5).toFixed(1)}" x2="${(xPx + 3.5).toFixed(1)}" y2="${(yPx - 3.5).toFixed(1)}" stroke="#262b30" stroke-width="1"/>`,
        );
      }
      for (let i = 0; i < stops.length - 1; i++) {
        const span = stops[i + 1] - stops[i];
        if (span < 0.15) continue;
        const midX = Number(X((stops[i] + stops[i + 1]) / 2));
        dimParts.push(
          `<text x="${midX.toFixed(1)}" y="${(yPx + (labelAbove ? -5 : 13)).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#262b30">${fmtDim(span, options.dimensionUnits)}</text>`,
        );
      }
    };

    const drawVChain = (stops: number[], xWorld: number, witnessFrom: number, labelLeft: boolean) => {
      if (stops.length < 2) return;
      const xPx = Number(X(xWorld));
      const wFrom = Number(X(witnessFrom));
      dimParts.push(
        `<line x1="${xPx.toFixed(1)}" y1="${Y(stops[0])}" x2="${xPx.toFixed(1)}" y2="${Y(stops[stops.length - 1])}" stroke="#4a5360" stroke-width="0.8"/>`,
      );
      for (const s of stops) {
        const yPx = Number(Y(s));
        dimParts.push(
          `<line x1="${wFrom.toFixed(1)}" y1="${yPx.toFixed(1)}" x2="${(xPx + (labelLeft ? -5 : 5)).toFixed(1)}" y2="${yPx.toFixed(1)}" stroke="#adb5bf" stroke-width="0.6"/>`,
          `<line x1="${(xPx - 3.5).toFixed(1)}" y1="${(yPx + 3.5).toFixed(1)}" x2="${(xPx + 3.5).toFixed(1)}" y2="${(yPx - 3.5).toFixed(1)}" stroke="#262b30" stroke-width="1"/>`,
        );
      }
      for (let i = 0; i < stops.length - 1; i++) {
        const span = stops[i + 1] - stops[i];
        if (span < 0.15) continue;
        const midY = Number(Y((stops[i] + stops[i + 1]) / 2));
        const tx = xPx + (labelLeft ? -6 : 12);
        dimParts.push(
          `<text x="${tx.toFixed(1)}" y="${midY.toFixed(1)}" text-anchor="middle" font-size="9.5" fill="#262b30" transform="rotate(-90 ${tx.toFixed(1)} ${midY.toFixed(1)})">${fmtDim(span, options.dimensionUnits)}</text>`,
        );
      }
    };

    const innerGap = 24 / scale;
    const outerGap = 48 / scale;
    // Top (North) sub-chain + overall chain
    if (xStops.length > 2) drawHChain(xStops, bounds.maxY + innerGap, bounds.maxY + 4 / scale, true);
    drawHChain([xMin, xMax], bounds.maxY + (xStops.length > 2 ? outerGap : innerGap), bounds.maxY + 4 / scale, true);
    // Left (West) sub-chain + overall chain
    if (yStops.length > 2) drawVChain(yStops, bounds.minX - innerGap, bounds.minX - 4 / scale, true);
    drawVChain([yMin, yMax], bounds.minX - (yStops.length > 2 ? outerGap : innerGap), bounds.minX - 4 / scale, true);

    parts.push(`<g class="dimensions">${dimParts.join('')}</g>`);
  }

  // Floor sub-caption when rendering multiple floors
  if (floor) {
    const capY = viewport.y + viewport.height - 6;
    parts.push(
      `<text x="${(viewport.x + viewport.width / 2).toFixed(1)}" y="${capY.toFixed(1)}" text-anchor="middle" font-size="11" font-weight="600" fill="#3a4046">${esc(floor.name)} · EL ${floor.elevation >= 0 ? '+' : ''}${floor.elevation.toFixed(2)} m · H ${floor.height.toFixed(2)} m</text>`,
    );
  }

  return `<g class="floor-sheet">${parts.join('\n')}</g>`;
}

/**
 * Export a Kerros ProjectDocument as a dimensioned architectural blueprint SVG
 * with wall poché, door swings, window glazing, stair treads, dimension chains,
 * scale bar, north arrow, and title block.
 */
export function exportArchitecturalSvg(project: ProjectDocument, options: ArchitecturalExportOptions = {}): string {
  const width = options.width ?? 1400;
  const dimensionUnits = options.dimensionUnits ?? 'm';
  const showGrid = options.showGrid ?? true;
  const showDimensions = options.showDimensions ?? true;
  const showTitleBlock = options.showTitleBlock ?? true;

  const desc = describeProject(project);
  const selectedFloors: (Floor | null)[] = options.allFloors
    ? [...project.floors].sort((a, b) => a.elevation - b.elevation)
    : [chooseFloor(project, options.floorId)];
  const floorsToDraw = selectedFloors.length ? selectedFloors : [null];

  const margin = 26;
  const footerH = showTitleBlock ? 92 : 24;
  const colGap = 28;
  const cols = floorsToDraw.length;
  const cellW = (width - margin * 2 - colGap * (cols - 1)) / cols;
  const padPx = showDimensions ? 76 : 32;

  // Compute common metric scale across all displayed floors so storeys align visually
  let maxPlanW = 1;
  let maxPlanH = 1;
  for (const fl of floorsToDraw) {
    const b = floorBounds(project, fl ? fl.id : null);
    maxPlanW = Math.max(maxPlanW, b.maxX - b.minX);
    maxPlanH = Math.max(maxPlanH, b.maxY - b.minY);
  }
  const scaleX = Math.max(8, (cellW - padPx * 2) / maxPlanW);
  const maxBodyH = Math.min(920, Math.max(460, maxPlanH * scaleX + padPx * 2 + 24));
  const scale = Math.min(scaleX, (maxBodyH - padPx * 2 - 24) / maxPlanH);
  const bodyH = Math.max(420, Math.round(maxPlanH * scale + padPx * 2 + 28));
  const totalH = margin * 2 + bodyH + footerH;

  const floorGroups = floorsToDraw.map((fl, idx) =>
    renderFloorGroup(
      project,
      fl,
      { x: margin + idx * (cellW + colGap), y: margin, width: cellW, height: bodyH },
      scale,
      { dimensionUnits, showGrid, showDimensions },
    ),
  );

  // Scale bar (choose clean metric step: 1, 2, 5, 10, 20 m)
  const targetPx = 120;
  const rawMetres = targetPx / scale;
  const barMetres = [1, 2, 5, 10, 20, 50].find(v => v >= rawMetres * 0.75) ?? 5;
  const barPx = barMetres * scale;

  const bearing = project.origin[2] ?? 0;
  const dateStr = options.date ?? new Date().toISOString().slice(0, 10);
  const drawnBy = options.drawnBy ?? 'Kerros';

  const footerTop = margin + bodyH;
  const titleBlock = showTitleBlock
    ? `<g class="title-block">` +
      `<line x1="${margin}" y1="${footerTop}" x2="${width - margin}" y2="${footerTop}" stroke="#262b30" stroke-width="1.2"/>` +
      // Scale bar on bottom-left
      `<g transform="translate(${margin + 18}, ${footerTop + 34})">` +
      `<rect x="0" y="0" width="${(barPx / 2).toFixed(1)}" height="6" fill="#262b30" stroke="#262b30" stroke-width="0.8"/>` +
      `<rect x="${(barPx / 2).toFixed(1)}" y="0" width="${(barPx / 2).toFixed(1)}" height="6" fill="#ffffff" stroke="#262b30" stroke-width="0.8"/>` +
      `<text x="0" y="19" font-size="9" fill="#525b66">0</text>` +
      `<text x="${(barPx / 2).toFixed(1)}" y="19" text-anchor="middle" font-size="9" fill="#525b66">${(barMetres / 2).toFixed(barMetres % 2 ? 1 : 0)}</text>` +
      `<text x="${barPx.toFixed(1)}" y="19" text-anchor="middle" font-size="9" fill="#262b30" font-weight="600">${barMetres} m</text>` +
      `<text x="0" y="-8" font-size="9" font-weight="600" fill="#525b66" letter-spacing="0.06em">GRAPHIC SCALE</text>` +
      `</g>` +
      // North arrow (rotated counter-clockwise by site bearing so N points to true north)
      `<g transform="translate(${margin + 210}, ${footerTop + 46}) rotate(${(-bearing).toFixed(1)})">` +
      `<circle cx="0" cy="0" r="18" fill="none" stroke="#262b30" stroke-width="0.9"/>` +
      `<polygon points="0,-16 5,6 0,2 -5,6" fill="#262b30"/>` +
      `<text x="0" y="-21" text-anchor="middle" font-size="9" font-weight="700" fill="#262b30">N</text>` +
      `</g>` +
      // Metadata block on bottom-right
      `<g transform="translate(${width - margin - 460}, ${footerTop})">` +
      `<line x1="0" y1="0" x2="0" y2="${footerH}" stroke="#262b30" stroke-width="1"/>` +
      `<text x="16" y="25" font-size="14" font-weight="700" fill="#181b20">${esc(project.name)}</text>` +
      `<text x="16" y="43" font-size="10.5" fill="#4f5864">${esc(
        options.allFloors
          ? `${project.floors.length} floors · ${desc.spaceCount} spaces · ${desc.totalAreaM2} m² net`
          : `${floorsToDraw[0]?.name ?? 'Site'} · ${desc.floors.find(f => f.id === floorsToDraw[0]?.id)?.totalAreaM2 ?? desc.totalAreaM2} m² net`,
      )}</text>` +
      `<text x="16" y="61" font-size="9.5" fill="#6f7885">Origin ${project.origin[0].toFixed(4)}°E, ${project.origin[1].toFixed(4)}°N${bearing ? ` · Bearing ${bearing}°` : ''} · ${esc(project.datum)}</text>` +
      `<text x="16" y="77" font-size="9.5" fill="#6f7885">Drawn by ${esc(drawnBy)} · ${esc(dateStr)} · Units: ${dimensionUnits}</text>` +
      `</g>` +
      `</g>`
    : '';

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalH}" viewBox="0 0 ${width} ${totalH}" role="img">`,
    `  <title>${esc(project.name)} — Architectural Floor Plan</title>`,
    `  <desc>${esc(desc.summary)}</desc>`,
    `  <style>text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }</style>`,
    `  <rect x="0" y="0" width="${width}" height="${totalH}" fill="#ffffff"/>`,
    `  <rect x="${margin}" y="${margin}" width="${width - margin * 2}" height="${totalH - margin * 2}" fill="none" stroke="#262b30" stroke-width="1.4"/>`,
    ...floorGroups,
    titleBlock,
    `</svg>`,
  ].join('\n');
}

// ——— AutoCAD R12 ASCII DXF Exporter (Y-up metres, zero dependencies) ———

function dxfPair(code: number, value: string | number): string {
  return `${code}\n${value}\n`;
}

function dxfLine(layer: string, x1: number, y1: number, x2: number, y2: number): string {
  return (
    dxfPair(0, 'LINE') +
    dxfPair(8, layer) +
    dxfPair(10, x1.toFixed(4)) +
    dxfPair(20, y1.toFixed(4)) +
    dxfPair(11, x2.toFixed(4)) +
    dxfPair(21, y2.toFixed(4))
  );
}

function dxfArc(layer: string, cx: number, cy: number, radius: number, startDeg: number, endDeg: number): string {
  const norm = (a: number) => ((a % 360) + 360) % 360;
  return (
    dxfPair(0, 'ARC') +
    dxfPair(8, layer) +
    dxfPair(10, cx.toFixed(4)) +
    dxfPair(20, cy.toFixed(4)) +
    dxfPair(40, radius.toFixed(4)) +
    dxfPair(50, norm(startDeg).toFixed(2)) +
    dxfPair(51, norm(endDeg).toFixed(2))
  );
}

function dxfPolyline(layer: string, pts: Point[], closed = true): string {
  if (pts.length < 2) return '';
  let out = dxfPair(0, 'POLYLINE') + dxfPair(8, layer) + dxfPair(66, 1) + dxfPair(70, closed ? 1 : 0);
  for (const [x, y] of pts) {
    out += dxfPair(0, 'VERTEX') + dxfPair(8, layer) + dxfPair(10, x.toFixed(4)) + dxfPair(20, y.toFixed(4));
  }
  out += dxfPair(0, 'SEQEND') + dxfPair(8, layer);
  return out;
}

function dxfText(layer: string, x: number, y: number, height: number, text: string): string {
  return (
    dxfPair(0, 'TEXT') +
    dxfPair(8, layer) +
    dxfPair(10, x.toFixed(4)) +
    dxfPair(20, y.toFixed(4)) +
    dxfPair(40, height.toFixed(3)) +
    dxfPair(1, text.replace(/[\r\n]+/g, ' '))
  );
}

/**
 * Export a Kerros floor as standard AutoCAD R12 ASCII DXF in Y-up metres with semantic layers
 * (`A-WALL`, `A-WALL-VIRTUAL`, `A-DOOR`, `A-GLAZ`, `A-STAIR`, `A-FURN`, `A-AREA`, `A-ANNO-TEXT`, `A-ANNO-DIMS`).
 */
export function exportArchitecturalDxf(project: ProjectDocument, options: ArchitecturalExportOptions = {}): string {
  const floor = chooseFloor(project, options.floorId);
  const floorId = floor ? floor.id : null;
  const dimensionUnits = options.dimensionUnits ?? 'm';

  const layers: [string, number][] = [
    ['A-WALL', 7],
    ['A-WALL-VIRTUAL', 4],
    ['A-DOOR', 2],
    ['A-GLAZ', 5],
    ['A-STAIR', 6],
    ['A-FURN', 8],
    ['A-AREA', 3],
    ['A-ANNO-TEXT', 7],
    ['A-ANNO-DIMS', 1],
  ];

  let out = '';
  // HEADER section (metres)
  out += dxfPair(0, 'SECTION') + dxfPair(2, 'HEADER');
  out += dxfPair(9, '$ACADVER') + dxfPair(1, 'AC1009');
  out += dxfPair(9, '$INSUNITS') + dxfPair(70, 6);
  out += dxfPair(0, 'ENDSEC');

  // TABLES section (layers)
  out += dxfPair(0, 'SECTION') + dxfPair(2, 'TABLES');
  out += dxfPair(0, 'TABLE') + dxfPair(2, 'LAYER') + dxfPair(70, layers.length);
  for (const [name, color] of layers) {
    out += dxfPair(0, 'LAYER') + dxfPair(2, name) + dxfPair(70, 0) + dxfPair(62, color) + dxfPair(6, 'CONTINUOUS');
  }
  out += dxfPair(0, 'ENDTAB') + dxfPair(0, 'ENDSEC');

  // ENTITIES section
  out += dxfPair(0, 'SECTION') + dxfPair(2, 'ENTITIES');

  const floorBarriers = project.barriers.filter(b => b.floorId === floorId);
  const floorVbs = (project.virtualBoundaries ?? []).filter(v => v.floorId === floorId);
  const floorObjects = project.objects.filter(o => o.floorId === floorId);

  // Walls + openings
  for (const b of floorBarriers) {
    const { a, len, ux, uy, nx, ny } = barrierGeometry(project, b);
    if (len < 1e-4) continue;
    const cuts = cutsForBarrier(project, b.id, len);
    const spans = solidSpans(len, cuts);
    const halfT = b.thickness / 2;

    for (const [s0, s1] of spans) {
      const p0: Point = [a[0] + ux * s0, a[1] + uy * s0];
      const p1: Point = [a[0] + ux * s1, a[1] + uy * s1];
      out += dxfPolyline('A-WALL', [
        [p0[0] + nx * halfT, p0[1] + ny * halfT],
        [p1[0] + nx * halfT, p1[1] + ny * halfT],
        [p1[0] - nx * halfT, p1[1] - ny * halfT],
        [p0[0] - nx * halfT, p0[1] - ny * halfT],
      ]);
    }

    for (const cut of cuts) {
      const o = cut.obj;
      const pStart: Point = [a[0] + ux * cut.start, a[1] + uy * cut.start];
      const pEnd: Point = [a[0] + ux * cut.end, a[1] + uy * cut.end];
      if (o.kind === 'window') {
        out += dxfPolyline('A-GLAZ', [
          [pStart[0] + nx * halfT, pStart[1] + ny * halfT],
          [pEnd[0] + nx * halfT, pEnd[1] + ny * halfT],
          [pEnd[0] - nx * halfT, pEnd[1] - ny * halfT],
          [pStart[0] - nx * halfT, pStart[1] - ny * halfT],
        ]);
        out += dxfLine('A-GLAZ', pStart[0], pStart[1], pEnd[0], pEnd[1]);
      } else {
        const swingSign = o.doorSwing ?? 1;
        const hingeRight = o.doorHinge === 'right';
        const leaf =
          o.doorType === 'storefront' ? Math.min(o.width / 2, 1.35) : o.doorType === 'double' ? o.width / 2 : o.width;
        const emitSwing = (hinge: Point, latch: Point) => {
          const tip: Point = [hinge[0] + nx * swingSign * leaf, hinge[1] + ny * swingSign * leaf];
          out += dxfLine('A-DOOR', hinge[0], hinge[1], tip[0], tip[1]);
          const a1 = (Math.atan2(latch[1] - hinge[1], latch[0] - hinge[0]) * 180) / Math.PI;
          const a2 = (Math.atan2(tip[1] - hinge[1], tip[0] - hinge[0]) * 180) / Math.PI;
          const diff = (((a2 - a1) % 360) + 360) % 360;
          if (diff <= 180) out += dxfArc('A-DOOR', hinge[0], hinge[1], leaf, a1, a2);
          else out += dxfArc('A-DOOR', hinge[0], hinge[1], leaf, a2, a1);
        };
        if (o.doorType === 'revolving') {
          const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
          const rM = Math.max(0.85, Math.min(o.width * 0.45, 1.45));
          out += dxfArc('A-DOOR', mid[0], mid[1], rM, 0, 359.9);
          out += dxfLine('A-DOOR', mid[0] - ux * rM, mid[1] - uy * rM, mid[0] + ux * rM, mid[1] + uy * rM);
          out += dxfLine('A-DOOR', mid[0] - nx * rM, mid[1] - ny * rM, mid[0] + nx * rM, mid[1] + ny * rM);
        } else if (o.doorType === 'arch' || o.doorType === 'vestibule') {
          out += dxfLine('A-DOOR', pStart[0], pStart[1], pEnd[0], pEnd[1]);
        } else if (o.doorType === 'double' || o.doorType === 'storefront') {
          const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
          emitSwing([mid[0] - ux * leaf, mid[1] - uy * leaf], mid);
          emitSwing([mid[0] + ux * leaf, mid[1] + uy * leaf], mid);
        } else {
          emitSwing(hingeRight ? pEnd : pStart, hingeRight ? pStart : pEnd);
        }
      }
    }
  }

  // Virtual boundaries
  for (const vb of floorVbs) {
    const [a, z] = barrierEnds(project, vb);
    out += dxfLine('A-WALL-VIRTUAL', a[0], a[1], z[0], z[1]);
  }

  // Rooms, stairs, elevators, fixtures
  for (const o of floorObjects) {
    if (o.kind === 'door' || o.kind === 'window' || o.kind === 'gate') continue;
    if (isArea(o.kind)) {
      for (const ring of o.rings ?? footprint(o)) {
        out += dxfPolyline('A-AREA', openRing(ring), true);
      }
      out += dxfText('A-ANNO-TEXT', o.position[0], o.position[1], 0.25, `${o.name} (${objectArea(o).toFixed(1)} m2)`);
    } else if (o.kind === 'stairs' || o.kind === 'elevator') {
      for (const ring of footprint(o)) out += dxfPolyline('A-STAIR', openRing(ring), true);
      out += dxfText('A-ANNO-TEXT', o.position[0], o.position[1], 0.2, o.name);
    } else {
      for (const ring of footprint(o)) out += dxfPolyline('A-FURN', openRing(ring), true);
    }
  }

  // Overall exterior dimension lines
  const bounds = floorBounds(project, floorId);
  if (options.showDimensions ?? true) {
    const off = 0.8;
    const w = bounds.maxX - bounds.minX;
    const d = bounds.maxY - bounds.minY;
    // North overall
    out += dxfLine('A-ANNO-DIMS', bounds.minX, bounds.maxY + off, bounds.maxX, bounds.maxY + off);
    out += dxfLine('A-ANNO-DIMS', bounds.minX, bounds.maxY + 0.15, bounds.minX, bounds.maxY + off + 0.15);
    out += dxfLine('A-ANNO-DIMS', bounds.maxX, bounds.maxY + 0.15, bounds.maxX, bounds.maxY + off + 0.15);
    out += dxfText(
      'A-ANNO-DIMS',
      (bounds.minX + bounds.maxX) / 2,
      bounds.maxY + off + 0.2,
      0.22,
      fmtDim(w, dimensionUnits),
    );
    // West overall
    out += dxfLine('A-ANNO-DIMS', bounds.minX - off, bounds.minY, bounds.minX - off, bounds.maxY);
    out += dxfLine('A-ANNO-DIMS', bounds.minX - 0.15, bounds.minY, bounds.minX - off - 0.15, bounds.minY);
    out += dxfLine('A-ANNO-DIMS', bounds.minX - 0.15, bounds.maxY, bounds.minX - off - 0.15, bounds.maxY);
    out += dxfText(
      'A-ANNO-DIMS',
      bounds.minX - off - 0.5,
      (bounds.minY + bounds.maxY) / 2,
      0.22,
      fmtDim(d, dimensionUnits),
    );
  }

  out += dxfPair(0, 'ENDSEC') + dxfPair(0, 'EOF');
  return out;
}
