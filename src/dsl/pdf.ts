import { barrierEnds, footprint, objectArea, openRing } from '../model/geometry';
import { isArea, type Floor, type Point, type ProjectDocument, type Ring } from '../model/types';
import { describeProject } from './analyze';
import {
  barrierGeometry,
  chooseFloor,
  cutsForBarrier,
  floorBounds,
  uniqueSorted,
  wallPochePolygons,
  type ArchitecturalExportOptions,
} from './drawing';

export type PaperSize = 'A4' | 'A3' | 'A2';

export interface ArchitecturalPdfOptions extends ArchitecturalExportOptions {
  /** ISO sheet size in landscape orientation (default 'A3'). */
  paperSize?: PaperSize;
  /** Standard architectural metric scale denominator (e.g. 50, 100, 200). Auto-selected when omitted. */
  scaleDenominator?: number;
}

const MM_TO_PT = 72 / 25.4;

/** ISO landscape paper dimensions in mm: [width, height]. */
const PAPER_MM: Record<PaperSize, [number, number]> = {
  A4: [297, 210],
  A3: [420, 297],
  A2: [594, 420],
};

const STANDARD_SCALES = [20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 500, 1000];

const MATERIAL_RGB: Record<string, [number, number, number]> = {
  oak: [0.96, 0.94, 0.89],
  timber: [0.95, 0.91, 0.84],
  tile: [0.93, 0.95, 0.96],
  terrazzo: [0.94, 0.945, 0.953],
  carpet: [0.93, 0.95, 0.925],
  stone: [0.918, 0.925, 0.937],
  brick: [0.957, 0.922, 0.902],
  plaster: [0.969, 0.969, 0.965],
  grass: [0.902, 0.945, 0.89],
  paving: [0.925, 0.933, 0.941],
  wallpaper: [0.96, 0.95, 0.97],
};

const n = (v: number) => (Math.abs(v) < 1e-6 ? '0' : Number(v.toFixed(2)).toString());
const fmtDim = (metres: number, units: 'm' | 'mm') =>
  units === 'mm' ? `${Math.round(metres * 1000)}` : `${metres.toFixed(2)} m`;

/** Encode text safely for PDF Type1 WinAnsiEncoding literal strings using octal escapes for 0x80..0xFF. */
function pdfStr(text: string): string {
  const normalized = text.replace(/—/g, '-').replace(/–/g, '-');
  let out = '(';
  for (let i = 0; i < normalized.length; i++) {
    const code = normalized.charCodeAt(i);
    if (code === 0x5c) out += '\\\\';
    else if (code === 0x28) out += '\\(';
    else if (code === 0x29) out += '\\)';
    else if (code >= 0x20 && code <= 0x7e) out += normalized[i];
    else if (code >= 0xa0 && code <= 0xff) out += `\\${code.toString(8).padStart(3, '0')}`;
    else out += '?';
  }
  return `${out})`;
}

/** Approximate Helvetica text width in points for clean centered/right-aligned labels. */
function approxTextWidth(text: string, fontSize: number, bold = false): number {
  let units = 0;
  for (const ch of text) {
    if ('ilI.,:;!| '.includes(ch)) units += 0.28;
    else if ('fjt()[]-'.includes(ch)) units += 0.34;
    else if ('mwMW@%'.includes(ch)) units += 0.82;
    else if (ch >= 'A' && ch <= 'Z') units += 0.67;
    else units += 0.55;
  }
  return units * fontSize * (bold ? 1.05 : 1.0);
}

/** Emit a circular arc as cubic Bezier segments in PDF Y-up space. */
function pdfArcPath(cx: number, cy: number, r: number, startRad: number, endRad: number): string {
  let sweep = endRad - startRad;
  while (sweep > Math.PI) sweep -= Math.PI * 2;
  while (sweep < -Math.PI) sweep += Math.PI * 2;
  const segs = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
  const step = sweep / segs;
  const k = (4 / 3) * Math.tan(step / 4);
  const parts: string[] = [`${n(cx + r * Math.cos(startRad))} ${n(cy + r * Math.sin(startRad))} m`];
  for (let i = 0; i < segs; i++) {
    const a1 = startRad + step * i;
    const a2 = a1 + step;
    const c1 = Math.cos(a1),
      s1 = Math.sin(a1);
    const c2 = Math.cos(a2),
      s2 = Math.sin(a2);
    const x1 = cx + r * (c1 - k * s1);
    const y1 = cy + r * (s1 + k * c1);
    const x2 = cx + r * (c2 + k * s2);
    const y2 = cy + r * (s2 - k * c2);
    const x3 = cx + r * c2;
    const y3 = cy + r * s2;
    parts.push(`${n(x1)} ${n(y1)} ${n(x2)} ${n(y2)} ${n(x3)} ${n(y3)} c`);
  }
  return parts.join('\n');
}

class PdfPageBuilder {
  private ops: string[] = [];

  strokeRgb(r: number, g: number, b: number) {
    this.ops.push(`${n(r)} ${n(g)} ${n(b)} RG`);
  }
  fillRgb(r: number, g: number, b: number) {
    this.ops.push(`${n(r)} ${n(g)} ${n(b)} rg`);
  }
  lineWidth(w: number) {
    this.ops.push(`${n(w)} w`);
  }
  lineCap(cap: 0 | 1 | 2) {
    this.ops.push(`${cap} J`);
  }
  lineJoin(join: 0 | 1 | 2) {
    this.ops.push(`${join} j`);
  }
  dash(pattern: number[] = []) {
    this.ops.push(`[${pattern.map(n).join(' ')}] 0 d`);
  }
  save() {
    this.ops.push('q');
  }
  restore() {
    this.ops.push('Q');
  }
  line(x1: number, y1: number, x2: number, y2: number) {
    this.ops.push(`${n(x1)} ${n(y1)} m ${n(x2)} ${n(y2)} l S`);
  }
  rect(x: number, y: number, w: number, h: number, paint: 'S' | 'f' | 'B' = 'S') {
    this.ops.push(`${n(x)} ${n(y)} ${n(w)} ${n(h)} re ${paint}`);
  }
  polygon(pts: Point[], paint: 'S' | 'f' | 'B' | 'f*' = 'B') {
    if (pts.length < 2) return;
    const path = [`${n(pts[0][0])} ${n(pts[0][1])} m`];
    for (let i = 1; i < pts.length; i++) path.push(`${n(pts[i][0])} ${n(pts[i][1])} l`);
    path.push(`h ${paint}`);
    this.ops.push(path.join(' '));
  }
  multiPolygon(rings: Point[][], paint: 'f*' | 'B*' = 'f*') {
    const segs: string[] = [];
    for (const pts of rings) {
      if (pts.length < 3) continue;
      segs.push(`${n(pts[0][0])} ${n(pts[0][1])} m`);
      for (let i = 1; i < pts.length; i++) segs.push(`${n(pts[i][0])} ${n(pts[i][1])} l`);
      segs.push('h');
    }
    if (segs.length) this.ops.push(`${segs.join(' ')} ${paint}`);
  }
  arc(cx: number, cy: number, r: number, startRad: number, endRad: number) {
    this.ops.push(`${pdfArcPath(cx, cy, r, startRad, endRad)} S`);
  }
  circle(cx: number, cy: number, r: number, paint: 'S' | 'f' | 'B' = 'S') {
    const k = r * 0.55228475;
    this.ops.push(
      `${n(cx + r)} ${n(cy)} m ` +
        `${n(cx + r)} ${n(cy + k)} ${n(cx + k)} ${n(cy + r)} ${n(cx)} ${n(cy + r)} c ` +
        `${n(cx - k)} ${n(cy + r)} ${n(cx - r)} ${n(cy + k)} ${n(cx - r)} ${n(cy)} c ` +
        `${n(cx - r)} ${n(cy - k)} ${n(cx - k)} ${n(cy - r)} ${n(cx)} ${n(cy - r)} c ` +
        `${n(cx + k)} ${n(cy - r)} ${n(cx + r)} ${n(cy - k)} ${n(cx + r)} ${n(cy)} c h ${paint}`,
    );
  }
  text(
    str: string,
    x: number,
    y: number,
    size: number,
    opts: { bold?: boolean; align?: 'left' | 'center' | 'right'; rotateDeg?: number } = {},
  ) {
    const font = opts.bold ? 'F2' : 'F1';
    const w = approxTextWidth(str, size, opts.bold);
    const dx = opts.align === 'center' ? -w / 2 : opts.align === 'right' ? -w : 0;
    if (opts.rotateDeg) {
      const rad = (opts.rotateDeg * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      const tx = x + dx * c;
      const ty = y + dx * s;
      this.ops.push(
        `BT /${font} ${n(size)} Tf ${n(c)} ${n(s)} ${n(-s)} ${n(c)} ${n(tx)} ${n(ty)} Tm ${pdfStr(str)} Tj ET`,
      );
    } else {
      this.ops.push(`BT /${font} ${n(size)} Tf 1 0 0 1 ${n(x + dx)} ${n(y)} Tm ${pdfStr(str)} Tj ET`);
    }
  }
  /** Push a local coordinate transform: translate(tx, ty) then rotate(deg CCW). */
  transform(tx: number, ty: number, deg = 0) {
    const rad = (deg * Math.PI) / 180;
    const c = Math.cos(rad);
    const s = Math.sin(rad);
    this.ops.push(`${n(c)} ${n(s)} ${n(-s)} ${n(c)} ${n(tx)} ${n(ty)} cm`);
  }

  toStream(): string {
    return `${this.ops.join('\n')}\n`;
  }
}

function drawFloorPage(
  doc: ProjectDocument,
  floor: Floor | null,
  pageIndex: number,
  totalPages: number,
  pageW: number,
  pageH: number,
  scaleDenom: number,
  options: Required<
    Pick<
      ArchitecturalPdfOptions,
      'dimensionUnits' | 'showGrid' | 'showDimensions' | 'showTitleBlock' | 'drawnBy' | 'date'
    >
  >,
): string {
  const p = new PdfPageBuilder();
  const floorId = floor ? floor.id : null;
  const desc = describeProject(doc);
  const floorDesc = floor ? desc.floors.find(f => f.id === floor.id) : undefined;

  const margin = 12 * MM_TO_PT;
  const innerMargin = 14.5 * MM_TO_PT;
  const titleH = options.showTitleBlock ? 28 * MM_TO_PT : 0;

  // White paper background & double architectural sheet frame
  p.fillRgb(1, 1, 1);
  p.rect(0, 0, pageW, pageH, 'f');
  p.strokeRgb(0.15, 0.17, 0.19);
  p.lineWidth(1.2);
  p.rect(margin, margin, pageW - margin * 2, pageH - margin * 2, 'S');
  p.lineWidth(0.45);
  p.rect(innerMargin, innerMargin, pageW - innerMargin * 2, pageH - innerMargin * 2, 'S');

  // Drawing viewport above the title strip
  const vpLeft = innerMargin + 10;
  const vpBottom = innerMargin + titleH + 10;
  const vpW = pageW - innerMargin * 2 - 20;
  const vpH = pageH - innerMargin * 2 - titleH - 20;

  // Exact metric scale: 1 metre = (1000 / scaleDenom) mm * MM_TO_PT points
  const scale = (1000 / scaleDenom) * MM_TO_PT;
  const bounds = floorBounds(doc, floorId);
  const planW = Math.max(1, bounds.maxX - bounds.minX);
  const planH = Math.max(1, bounds.maxY - bounds.minY);
  const dimPad = options.showDimensions ? 24 : 8;
  const originX = vpLeft + dimPad + (vpW - dimPad * 2 - planW * scale) / 2 - bounds.minX * scale;
  const originY = vpBottom + (vpH - dimPad - planH * scale) / 2 - bounds.minY * scale;

  const X = (wx: number) => originX + wx * scale;
  const Y = (wy: number) => originY + wy * scale;

  // 1. Subtle 1 m architectural drafting grid
  if (options.showGrid) {
    p.strokeRgb(0.92, 0.93, 0.95);
    p.lineWidth(0.35);
    const gx0 = Math.floor(bounds.minX);
    const gx1 = Math.ceil(bounds.maxX);
    const gy0 = Math.floor(bounds.minY);
    const gy1 = Math.ceil(bounds.maxY);
    for (let x = gx0; x <= gx1; x++) p.line(X(x), Y(gy0), X(x), Y(gy1));
    for (let y = gy0; y <= gy1; y++) p.line(X(gx0), Y(y), X(gx1), Y(y));
  }

  // 2. Room fills (material-coded tints, supporting holes via even-odd fill)
  const floorObjects = doc.objects.filter(o => o.floorId === floorId);
  const areaObjs = floorObjects.filter(o => isArea(o.kind));
  for (const o of areaObjs) {
    const rings = o.rings ?? footprint(o);
    if (!rings.length) continue;
    const rgb = (o.material && MATERIAL_RGB[o.material]) || [0.965, 0.969, 0.976];
    p.fillRgb(rgb[0], rgb[1], rgb[2]);
    p.multiPolygon(
      rings.map(r => openRing(r).map(([x, y]) => [X(x), Y(y)] as Point)),
      'f*',
    );
  }

  // 3. Stairs, elevators & furniture
  for (const o of floorObjects) {
    if (isArea(o.kind) || o.kind === 'door' || o.kind === 'window' || o.kind === 'gate') continue;
    const cx = X(o.position[0]);
    const cy = Y(o.position[1]);
    const w = o.width * scale;
    const d = o.depth * scale;
    const rot = o.rotation ?? 0;

    p.save();
    p.transform(cx, cy, rot);
    if (o.kind === 'stairs') {
      if (o.stairModel === 'spiral') {
        const r = Math.min(w, d) / 2;
        const core = Math.max(1.8, r * 0.18);
        p.fillRgb(0.985, 0.985, 0.975);
        p.strokeRgb(0.22, 0.25, 0.28);
        p.lineWidth(0.75);
        p.circle(0, 0, r, 'B');
        p.strokeRgb(0.45, 0.49, 0.53);
        p.lineWidth(0.45);
        const steps = 12;
        for (let i = 0; i < steps; i++) {
          const ang = (i * Math.PI * 2) / steps;
          p.line(Math.cos(ang) * core, Math.sin(ang) * core, Math.cos(ang) * r, Math.sin(ang) * r);
        }
        p.fillRgb(0.22, 0.25, 0.28);
        p.circle(0, 0, core, 'f');
        p.strokeRgb(0.15, 0.17, 0.19);
        p.lineWidth(0.65);
        p.arc(0, 0, r * 0.62, 0, Math.PI * 1.45);
      } else {
        p.fillRgb(0.985, 0.985, 0.975);
        p.strokeRgb(0.22, 0.25, 0.28);
        p.lineWidth(0.8);
        p.rect(-w / 2, -d / 2, w, d, 'B');
        const treads = Math.max(6, Math.round(Math.max(o.width, o.depth) / 0.28));
        p.strokeRgb(0.45, 0.49, 0.53);
        p.lineWidth(0.45);
        if (o.stairModel === 'switchback') {
          const half = Math.max(4, Math.floor(treads / 2));
          const landingH = d * 0.26;
          const flightH = d - landingH;
          p.line(0, -d / 2, 0, d / 2 - landingH);
          for (let i = 1; i <= half; i++) {
            const yy = -d / 2 + (flightH * i) / half;
            p.line(-w / 2, yy, w / 2, yy);
          }
          p.strokeRgb(0.15, 0.17, 0.19);
          p.lineWidth(0.7);
          p.line(-w / 4, -d * 0.36, -w / 4, d * 0.32);
          p.line(-w / 4, d * 0.32, w / 4, d * 0.32);
          p.line(w / 4, d * 0.32, w / 4, -d * 0.28);
          p.line(w / 4 - 3, -d * 0.28 + 4, w / 4, -d * 0.28);
          p.line(w / 4 + 3, -d * 0.28 + 4, w / 4, -d * 0.28);
        } else {
          for (let i = 1; i < treads; i++) {
            const yy = -d / 2 + (d * i) / treads;
            p.line(-w / 2, yy, w / 2, yy);
          }
          p.strokeRgb(0.15, 0.17, 0.19);
          p.lineWidth(0.7);
          p.line(0, -d * 0.38, 0, d * 0.38);
          p.line(-3, d * 0.38 - 4.5, 0, d * 0.38);
          p.line(3, d * 0.38 - 4.5, 0, d * 0.38);
        }
      }
    } else if (o.kind === 'elevator') {
      p.fillRgb(0.95, 0.96, 0.97);
      p.strokeRgb(0.15, 0.17, 0.19);
      p.lineWidth(0.9);
      p.rect(-w / 2, -d / 2, w, d, 'B');
      p.strokeRgb(0.55, 0.59, 0.63);
      p.lineWidth(0.5);
      p.line(-w / 2, -d / 2, w / 2, d / 2);
      p.line(-w / 2, d / 2, w / 2, -d / 2);
      p.fillRgb(0.15, 0.17, 0.19);
      p.text('LIFT', 0, -2.5, Math.min(7.5, Math.max(5, w * 0.26)), { bold: true, align: 'center' });
    } else if (o.kind === 'camera') {
      p.fillRgb(0.38, 0.35, 0.91);
      p.strokeRgb(0.38, 0.35, 0.91);
      p.circle(0, 0, 2.2, 'f');
    } else if (o.model === 'tree') {
      const r = Math.min(w, d) / 2;
      p.fillRgb(0.86, 0.91, 0.83);
      p.strokeRgb(0.36, 0.48, 0.32);
      p.lineWidth(0.65);
      p.circle(0, 0, r, 'B');
      p.fillRgb(0.42, 0.33, 0.23);
      p.circle(0, 0, Math.max(1.4, r * 0.16), 'f');
    } else {
      p.fillRgb(1, 1, 1);
      p.strokeRgb(0.52, 0.56, 0.6);
      p.lineWidth(0.55);
      p.rect(-w / 2, -d / 2, w, d, 'B');
      if (o.model === 'bed') {
        const ph = Math.min(d * 0.24, 9);
        const pw = w * 0.42;
        p.rect(-w / 2 + 2, d / 2 - ph - 2, pw, ph, 'S');
        p.rect(w / 2 - pw - 2, d / 2 - ph - 2, pw, ph, 'S');
        p.line(-w / 2, d / 2 - ph - 5, w / 2, d / 2 - ph - 5);
      } else if (o.model === 'shower') {
        p.line(-w / 2, -d / 2, w / 2, d / 2);
        p.line(-w / 2, d / 2, w / 2, -d / 2);
        p.circle(0, 0, 1.8, 'S');
      } else if (o.model === 'sauna') {
        for (let i = 1; i <= 3; i++) {
          const xx = -w / 2 + (w * i) / 4;
          p.line(xx, -d / 2, xx, d / 2);
        }
      }
    }
    p.restore();
  }

  // 4. Virtual boundaries (dashed)
  const vbs = (doc.virtualBoundaries ?? []).filter(v => v.floorId === floorId);
  if (vbs.length) {
    p.save();
    p.strokeRgb(0.48, 0.52, 0.58);
    p.lineWidth(0.65);
    p.dash([4, 3]);
    for (const v of vbs) {
      const [a, z] = barrierEnds(doc, v);
      p.line(X(a[0]), Y(a[1]), X(z[0]), Y(z[1]));
    }
    p.restore();
  }

  // 5. Walls with seamless mitered & unioned architectural poché + opening cutouts + door swings + windows
  const floorBarriers = doc.barriers.filter(b => b.floorId === floorId);
  const poche = wallPochePolygons(doc, floorBarriers);

  p.save();
  p.lineCap(1);
  p.lineJoin(1);
  p.strokeRgb(0.08, 0.09, 0.1);
  p.lineWidth(0.4);
  const emitPoche = (polys: Ring[][], r: number, g: number, b: number) => {
    p.fillRgb(r, g, b);
    for (const rings of polys) {
      const mapped = rings
        .map(ring => openRing(ring).map(([x, y]): Point => [X(x), Y(y)]))
        .filter(pts => pts.length >= 3);
      if (mapped.length) p.multiPolygon(mapped, 'B*');
    }
  };
  emitPoche(poche.fences, 0.55, 0.59, 0.64);
  emitPoche(poche.walls, 0.15, 0.17, 0.19);
  p.restore();

  p.save();
  p.lineCap(1);
  p.lineJoin(1);
  for (const b of floorBarriers) {
    const { a, len, ux, uy, nx, ny } = barrierGeometry(doc, b);
    if (len < 1e-4) continue;
    const cuts = cutsForBarrier(doc, b.id, len);
    const halfT = b.thickness / 2;

    for (const cut of cuts) {
      const o = cut.obj;
      const pStart: Point = [a[0] + ux * cut.start, a[1] + uy * cut.start];
      const pEnd: Point = [a[0] + ux * cut.end, a[1] + uy * cut.end];

      if (o.kind === 'window') {
        const gOff = halfT * 0.35;
        p.fillRgb(1, 1, 1);
        p.strokeRgb(0.15, 0.17, 0.19);
        p.lineWidth(0.55);
        p.polygon(
          [
            [X(pStart[0] + nx * halfT), Y(pStart[1] + ny * halfT)],
            [X(pEnd[0] + nx * halfT), Y(pEnd[1] + ny * halfT)],
            [X(pEnd[0] - nx * halfT), Y(pEnd[1] - ny * halfT)],
            [X(pStart[0] - nx * halfT), Y(pStart[1] - ny * halfT)],
          ],
          'B',
        );
        p.strokeRgb(0.2, 0.45, 0.72);
        p.lineWidth(0.65);
        p.line(X(pStart[0] + nx * gOff), Y(pStart[1] + ny * gOff), X(pEnd[0] + nx * gOff), Y(pEnd[1] + ny * gOff));
        p.line(X(pStart[0] - nx * gOff), Y(pStart[1] - ny * gOff), X(pEnd[0] - nx * gOff), Y(pEnd[1] - ny * gOff));
      } else {
        const swingSign = o.doorSwing ?? 1;
        const hingeRight = o.doorHinge === 'right';
        // Jamb ticks
        p.strokeRgb(0.15, 0.17, 0.19);
        p.lineWidth(0.8);
        p.line(
          X(pStart[0] + nx * halfT),
          Y(pStart[1] + ny * halfT),
          X(pStart[0] - nx * halfT),
          Y(pStart[1] - ny * halfT),
        );
        p.line(X(pEnd[0] + nx * halfT), Y(pEnd[1] + ny * halfT), X(pEnd[0] - nx * halfT), Y(pEnd[1] - ny * halfT));

        if (o.doorType === 'sliding') {
          const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
          p.lineWidth(1.2);
          p.line(
            X(pStart[0] + nx * halfT * 0.4),
            Y(pStart[1] + ny * halfT * 0.4),
            X(mid[0] + nx * halfT * 0.4),
            Y(mid[1] + ny * halfT * 0.4),
          );
          p.line(
            X(mid[0] - nx * halfT * 0.4),
            Y(mid[1] - ny * halfT * 0.4),
            X(pEnd[0] - nx * halfT * 0.4),
            Y(pEnd[1] - ny * halfT * 0.4),
          );
        } else if (o.doorType === 'revolving') {
          const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
          const rM = Math.max(0.85, Math.min(o.width * 0.45, 1.45));
          p.lineWidth(0.9);
          p.arc(X(mid[0]), Y(mid[1]), rM * scale, 0, Math.PI * 2);
          p.line(X(mid[0] - ux * rM), Y(mid[1] - uy * rM), X(mid[0] + ux * rM), Y(mid[1] + uy * rM));
          p.line(X(mid[0] - nx * rM), Y(mid[1] - ny * rM), X(mid[0] + nx * rM), Y(mid[1] + ny * rM));
        } else if (o.doorType === 'arch') {
          p.save();
          p.dash([2.5, 2]);
          p.lineWidth(0.6);
          p.line(
            X(pStart[0] + nx * halfT),
            Y(pStart[1] + ny * halfT),
            X(pEnd[0] + nx * halfT),
            Y(pEnd[1] + ny * halfT),
          );
          p.line(
            X(pStart[0] - nx * halfT),
            Y(pStart[1] - ny * halfT),
            X(pEnd[0] - nx * halfT),
            Y(pEnd[1] - ny * halfT),
          );
          p.restore();
        } else if (o.doorType === 'vestibule') {
          const depth = Math.max(1.2, Math.min(2.2, o.width * 0.28));
          const r1: Point = [pStart[0] - nx * swingSign * depth, pStart[1] - ny * swingSign * depth];
          const r2: Point = [pEnd[0] - nx * swingSign * depth, pEnd[1] - ny * swingSign * depth];
          p.lineWidth(1.0);
          p.line(X(pStart[0]), Y(pStart[1]), X(r1[0]), Y(r1[1]));
          p.line(X(r1[0]), Y(r1[1]), X(r2[0]), Y(r2[1]));
          p.line(X(r2[0]), Y(r2[1]), X(pEnd[0]), Y(pEnd[1]));
        } else {
          const leaf =
            o.doorType === 'storefront' ? Math.min(o.width / 2, 1.35) : o.doorType === 'double' ? o.width / 2 : o.width;
          const rPt = leaf * scale;
          const emitLeaf = (hinge: Point, latch: Point) => {
            const tip: Point = [hinge[0] + nx * swingSign * leaf, hinge[1] + ny * swingSign * leaf];
            p.strokeRgb(0.15, 0.17, 0.19);
            p.lineWidth(1.0);
            p.line(X(hinge[0]), Y(hinge[1]), X(tip[0]), Y(tip[1]));
            p.save();
            p.strokeRgb(0.45, 0.49, 0.54);
            p.lineWidth(0.55);
            p.dash([2.5, 2]);
            const a1 = Math.atan2(latch[1] - hinge[1], latch[0] - hinge[0]);
            const a2 = Math.atan2(tip[1] - hinge[1], tip[0] - hinge[0]);
            p.arc(X(hinge[0]), Y(hinge[1]), rPt, a1, a2);
            p.restore();
          };
          if (o.doorType === 'double' || o.doorType === 'storefront') {
            const mid: Point = [(pStart[0] + pEnd[0]) / 2, (pStart[1] + pEnd[1]) / 2];
            emitLeaf([mid[0] - ux * leaf, mid[1] - uy * leaf], mid);
            emitLeaf([mid[0] + ux * leaf, mid[1] + uy * leaf], mid);
          } else {
            emitLeaf(hingeRight ? pEnd : pStart, hingeRight ? pStart : pEnd);
          }
        }
      }
    }
  }
  p.restore();

  // 6. Room labels (name, area m², clear dimensions)
  for (const o of areaObjs) {
    const cx = X(o.position[0]);
    const cy = Y(o.position[1]);
    const area = objectArea(o);
    const roomPxW = o.width * scale;
    const roomPxD = o.depth * scale;
    if (roomPxW < 24 || roomPxD < 16) continue;
    const titleSize = Math.min(8.5, Math.max(5.5, roomPxW / 11));
    const subSize = Math.max(4.8, titleSize - 1.5);
    const showDims = roomPxW >= 48 && roomPxD >= 32;
    p.fillRgb(0.12, 0.14, 0.16);
    p.text(o.name, cx, cy + (showDims ? 4 : 1.5), titleSize, { bold: true, align: 'center' });
    p.fillRgb(0.35, 0.39, 0.44);
    p.text(`${area.toFixed(1)} m²`, cx, cy - (showDims ? 4.5 : 5.5), subSize, { align: 'center' });
    if (showDims) {
      p.fillRgb(0.5, 0.54, 0.59);
      p.text(`${o.width.toFixed(2)} × ${o.depth.toFixed(2)} m`, cx, cy - 11.5, Math.max(4.5, subSize - 0.6), {
        align: 'center',
      });
    }
  }

  // 7. Automatic exterior wall-axis dimension chains (North & West)
  if (options.showDimensions && floorBarriers.length) {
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

    const drawH = (stops: number[], yPt: number, witnessFromPt: number) => {
      if (stops.length < 2) return;
      p.strokeRgb(0.3, 0.34, 0.39);
      p.lineWidth(0.5);
      p.line(X(stops[0]), yPt, X(stops[stops.length - 1]), yPt);
      for (const s of stops) {
        const sx = X(s);
        p.strokeRgb(0.68, 0.72, 0.76);
        p.lineWidth(0.35);
        p.line(sx, witnessFromPt, sx, yPt + 3.5);
        p.strokeRgb(0.15, 0.17, 0.19);
        p.lineWidth(0.75);
        p.line(sx - 2.5, yPt - 2.5, sx + 2.5, yPt + 2.5);
      }
      p.fillRgb(0.15, 0.17, 0.19);
      for (let i = 0; i < stops.length - 1; i++) {
        const span = stops[i + 1] - stops[i];
        if (span < 0.15) continue;
        p.text(fmtDim(span, options.dimensionUnits), X((stops[i] + stops[i + 1]) / 2), yPt + 3.2, 6.5, {
          align: 'center',
        });
      }
    };

    const drawV = (stops: number[], xPt: number, witnessFromPt: number) => {
      if (stops.length < 2) return;
      p.strokeRgb(0.3, 0.34, 0.39);
      p.lineWidth(0.5);
      p.line(xPt, Y(stops[0]), xPt, Y(stops[stops.length - 1]));
      for (const s of stops) {
        const sy = Y(s);
        p.strokeRgb(0.68, 0.72, 0.76);
        p.lineWidth(0.35);
        p.line(witnessFromPt, sy, xPt - 3.5, sy);
        p.strokeRgb(0.15, 0.17, 0.19);
        p.lineWidth(0.75);
        p.line(xPt - 2.5, sy - 2.5, xPt + 2.5, sy + 2.5);
      }
      p.fillRgb(0.15, 0.17, 0.19);
      for (let i = 0; i < stops.length - 1; i++) {
        const span = stops[i + 1] - stops[i];
        if (span < 0.15) continue;
        p.text(fmtDim(span, options.dimensionUnits), xPt - 3.5, Y((stops[i] + stops[i + 1]) / 2), 6.5, {
          align: 'center',
          rotateDeg: 90,
        });
      }
    };

    const topBase = Y(bounds.maxY);
    if (xStops.length > 2) drawH(xStops, topBase + 16, topBase + 3);
    drawH([xMin, xMax], topBase + (xStops.length > 2 ? 32 : 16), topBase + 3);

    const leftBase = X(bounds.minX);
    if (yStops.length > 2) drawV(yStops, leftBase - 16, leftBase - 3);
    drawV([yMin, yMax], leftBase - (yStops.length > 2 ? 32 : 16), leftBase - 3);
  }

  // 8. Architectural Title Block, Scale Bar & Bearing-Rotated North Arrow
  if (options.showTitleBlock) {
    const tbTop = innerMargin + titleH;
    const tbLeft = innerMargin;
    const tbRight = pageW - innerMargin;
    const bearing = doc.origin[2] ?? 0;

    p.strokeRgb(0.15, 0.17, 0.19);
    p.lineWidth(0.9);
    p.line(tbLeft, tbTop, tbRight, tbTop);

    // Graphic scale bar (bottom-left)
    const barMetres = scaleDenom >= 250 ? 10 : scaleDenom >= 100 ? 5 : 2;
    const barPt = barMetres * scale;
    const barX = tbLeft + 14;
    const barY = innerMargin + 26;
    p.fillRgb(0.35, 0.39, 0.44);
    p.text(`SCALE 1:${scaleDenom}`, barX, barY + 14, 7.5, { bold: true });
    p.fillRgb(0.15, 0.17, 0.19);
    p.strokeRgb(0.15, 0.17, 0.19);
    p.lineWidth(0.6);
    p.rect(barX, barY, barPt / 2, 5, 'B');
    p.fillRgb(1, 1, 1);
    p.rect(barX + barPt / 2, barY, barPt / 2, 5, 'B');
    p.fillRgb(0.25, 0.28, 0.32);
    p.text('0', barX, barY - 10, 6.5);
    p.text(`${barMetres / 2}`, barX + barPt / 2, barY - 10, 6.5, { align: 'center' });
    p.text(`${barMetres} m`, barX + barPt, barY - 10, 6.5, { bold: true, align: 'center' });

    // North arrow (rotated CCW by bearing so N points true north)
    const nx = barX + Math.max(barPt, 90) + 46;
    const ny = innerMargin + titleH / 2 - 2;
    p.save();
    p.transform(nx, ny, bearing);
    p.strokeRgb(0.15, 0.17, 0.19);
    p.fillRgb(0.15, 0.17, 0.19);
    p.lineWidth(0.7);
    p.circle(0, 0, 14, 'S');
    p.polygon(
      [
        [0, 12],
        [4, -5],
        [0, -1.5],
        [-4, -5],
      ],
      'f',
    );
    p.text('N', 0, 16, 7, { bold: true, align: 'center' });
    p.restore();

    // Right title block grid (Project / Floor / Metadata / Sheet No.)
    const sheetColW = 74;
    const metaColW = 175;
    const titleColW = 240;
    const xSheet = tbRight - sheetColW;
    const xMeta = xSheet - metaColW;
    const xTitle = xMeta - titleColW;

    p.strokeRgb(0.15, 0.17, 0.19);
    p.lineWidth(0.75);
    p.line(xTitle, innerMargin, xTitle, tbTop);
    p.line(xMeta, innerMargin, xMeta, tbTop);
    p.line(xSheet, innerMargin, xSheet, tbTop);

    // Project & floor column
    p.fillRgb(0.45, 0.49, 0.54);
    p.text('PROJECT / DRAWING', xTitle + 10, tbTop - 12, 6, { bold: true });
    p.fillRgb(0.1, 0.11, 0.13);
    p.text(doc.name, xTitle + 10, tbTop - 27, 11, { bold: true });
    const floorTitle = floor
      ? `${floor.name}  (EL ${floor.elevation >= 0 ? '+' : ''}${floor.elevation.toFixed(2)} m, H ${floor.height.toFixed(2)} m)`
      : 'Outdoor Site Plan';
    p.fillRgb(0.28, 0.32, 0.36);
    p.text(floorTitle, xTitle + 10, tbTop - 42, 8);
    const areaLine = floorDesc
      ? `${floorDesc.spaceCount} spaces · ${floorDesc.totalAreaM2} m² net usable (${desc.totalAreaM2} m² building total)`
      : `${desc.spaceCount} spaces · ${desc.totalAreaM2} m² net usable`;
    p.fillRgb(0.42, 0.46, 0.51);
    p.text(areaLine, xTitle + 10, innerMargin + 10, 7);

    // Metadata column
    p.fillRgb(0.45, 0.49, 0.54);
    p.text('ORIGIN & DATUM', xMeta + 10, tbTop - 12, 6, { bold: true });
    p.fillRgb(0.22, 0.25, 0.29);
    p.text(
      `${doc.origin[0].toFixed(4)}°E, ${doc.origin[1].toFixed(4)}°N${bearing ? ` (Brg ${bearing}°)` : ''}`,
      xMeta + 10,
      tbTop - 25,
      7.2,
    );
    p.text(doc.datum, xMeta + 10, tbTop - 38, 7);
    p.fillRgb(0.42, 0.46, 0.51);
    p.text(`Drawn by ${options.drawnBy} · ${options.date}`, xMeta + 10, innerMargin + 22, 6.8);
    p.text(`Units: ${options.dimensionUnits} · Projection: Local ENU`, xMeta + 10, innerMargin + 10, 6.8);

    // Sheet number column
    const sheetNo = `A-${101 + pageIndex}`;
    p.fillRgb(0.45, 0.49, 0.54);
    p.text('SHEET', xSheet + sheetColW / 2, tbTop - 14, 6.5, { bold: true, align: 'center' });
    p.fillRgb(0.1, 0.11, 0.13);
    p.text(sheetNo, xSheet + sheetColW / 2, tbTop - 40, 16, { bold: true, align: 'center' });
    p.fillRgb(0.42, 0.46, 0.51);
    p.text(`${pageIndex + 1} of ${totalPages}`, xSheet + sheetColW / 2, innerMargin + 12, 7, { align: 'center' });
  }

  return p.toStream();
}

/**
 * Assemble a standards-compliant PDF 1.4 byte buffer with exact xref byte offsets
 * and built-in Helvetica / Helvetica-Bold vector fonts (zero dependencies).
 */
function buildPdfDocument(pageStreams: string[], pageW: number, pageH: number, title: string): Uint8Array {
  const encoder = new TextEncoder();
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  // Object 1: Catalog, Object 2: Pages (placeholders filled once page IDs are known)
  const catalogId = addObj('');
  const pagesId = addObj('');
  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const infoId = addObj(
    `<< /Title ${pdfStr(title)} /Creator (Kerros) /Producer (Kerros Architectural PDF Exporter) >>`,
  );

  const pageIds: number[] = [];
  for (const stream of pageStreams) {
    const streamBytes = encoder.encode(stream).length;
    const contentId = addObj(`<< /Length ${streamBytes} >>\nstream\n${stream}endstream`);
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${n(pageW)} ${n(pageH)}] ` +
        `/Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] =
    `<< /Type /Pages /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLen = 0;
  const push = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    byteLen += bytes.length;
  };

  // Header with binary comment hint
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteLen);
    push(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
  }

  const xrefOffset = byteLen;
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (let i = 1; i <= objects.length; i++) {
    push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  push(
    `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  const out = new Uint8Array(byteLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/**
 * Export a Kerros ProjectDocument as a print-ready, true-vector architectural PDF drawing set
 * (ISO A3/A4/A2 landscape, exact standard metric scale, one page per floor, with wall poché,
 * door swings, glazing, stair treads, dimension chains, scale bar, north arrow & title block).
 */
export function exportArchitecturalPdf(project: ProjectDocument, options: ArchitecturalPdfOptions = {}): Uint8Array {
  const paperSize: PaperSize = options.paperSize ?? 'A3';
  const [mmW, mmH] = PAPER_MM[paperSize];
  const pageW = mmW * MM_TO_PT;
  const pageH = mmH * MM_TO_PT;

  const dimensionUnits = options.dimensionUnits ?? 'm';
  const showGrid = options.showGrid ?? true;
  const showDimensions = options.showDimensions ?? true;
  const showTitleBlock = options.showTitleBlock ?? true;
  const drawnBy = options.drawnBy ?? 'Kerros';
  const date = options.date ?? new Date().toISOString().slice(0, 10);

  const allFloors = options.allFloors ?? options.floorId === undefined;
  const floorsToDraw: (Floor | null)[] = allFloors
    ? [...project.floors].sort((a, b) => a.elevation - b.elevation)
    : [chooseFloor(project, options.floorId)];
  const pages = floorsToDraw.length ? floorsToDraw : [null];

  // Choose one shared standard metric scale (1:50, 1:100, 1:200, ...) across all pages
  let maxPlanW = 1;
  let maxPlanH = 1;
  for (const fl of pages) {
    const b = floorBounds(project, fl ? fl.id : null);
    maxPlanW = Math.max(maxPlanW, b.maxX - b.minX);
    maxPlanH = Math.max(maxPlanH, b.maxY - b.minY);
  }
  const usableMmW = mmW - 29 - (showDimensions ? 24 : 8);
  const usableMmH = mmH - 29 - (showTitleBlock ? 28 : 0) - (showDimensions ? 20 : 8);
  const minDenom = Math.max((maxPlanW * 1000) / Math.max(40, usableMmW), (maxPlanH * 1000) / Math.max(40, usableMmH));
  const scaleDenom =
    options.scaleDenominator ?? STANDARD_SCALES.find(s => s >= minDenom) ?? Math.ceil(minDenom / 100) * 100;

  const streams = pages.map((fl, idx) =>
    drawFloorPage(project, fl, idx, pages.length, pageW, pageH, scaleDenom, {
      dimensionUnits,
      showGrid,
      showDimensions,
      showTitleBlock,
      drawnBy,
      date,
    }),
  );

  return buildPdfDocument(streams, pageW, pageH, `${project.name} — Architectural Floor Plans`);
}
