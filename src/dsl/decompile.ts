import { barrierEnds, distance, openRing } from '../model/geometry';
import {
  type Barrier,
  isArea,
  isOpening,
  type SiteObject,
  type Point,
  type ProjectDocument,
  type Ring,
  type RoofSection,
} from '../model/types';
import type { DslDecompileOptions } from './types';

function slug(raw: string, fallback: string): string {
  const cleaned = raw
    .replace(/^[bfrzpo]:/, '')
    .replace(/[^A-Za-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  if (!cleaned) return fallback;
  return /^[A-Za-z_]/.test(cleaned) ? cleaned : `${fallback}_${cleaned}`;
}

function uniqueSlug(raw: string, fallback: string, used: Set<string>): string {
  const base = slug(raw, fallback);
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let i = 2;
  while (used.has(`${base}_${i}`)) i++;
  const next = `${base}_${i}`;
  used.add(next);
  return next;
}

function fmt(n: number, precision: number): string {
  const s = Number(n.toFixed(precision)).toString();
  return s === '-0' ? '0' : s;
}

function esc(s: string): string {
  return `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function isAxisAlignedRect(ring: Ring): { x: number; y: number; w: number; d: number } | null {
  const pts = openRing(ring);
  if (pts.length !== 4) return null;
  const xs = [...new Set(pts.map(p => Number(p[0].toFixed(3))))].sort((a, b) => a - b);
  const ys = [...new Set(pts.map(p => Number(p[1].toFixed(3))))].sort((a, b) => a - b);
  if (xs.length !== 2 || ys.length !== 2) return null;
  return { x: xs[0], y: ys[0], w: xs[1] - xs[0], d: ys[1] - ys[0] };
}

interface BayWindowSpec {
  barrierId: string;
  name: string;
  bay: number;
  width: number;
  height?: number;
  sill?: number;
  color?: string;
}

/** Detect uniform bay-spaced windows on each barrier and collapse them into compact `windows ... bay` directives. */
function compressFloorOpenings(
  project: ProjectDocument,
  floorBarriers: Barrier[],
  openingObjs: SiteObject[],
  f: (n: number) => string,
): { singleOpenings: SiteObject[]; bayWindows: BayWindowSpec[] } {
  const barrierById = new Map(floorBarriers.map(b => [b.id, b]));
  const openingsByBarrier = new Map<string, SiteObject[]>();
  for (const o of openingObjs) {
    if (!o.barrierId || !barrierById.has(o.barrierId)) continue;
    const list = openingsByBarrier.get(o.barrierId);
    if (list) list.push(o);
    else openingsByBarrier.set(o.barrierId, [o]);
  }

  const collapsedIds = new Set<string>();
  const bayWindows: BayWindowSpec[] = [];
  const MARGIN = 0.55;

  for (const b of floorBarriers) {
    const items = openingsByBarrier.get(b.id);
    if (!items || items.length < 2) continue;
    const [ba, bb] = barrierEnds(project, b);
    const blen = distance(ba, bb);
    const usable = blen - 2 * MARGIN;
    if (usable <= 0.5) continue;

    // Group windows by identical visual & dimensional signature
    const winGroups = new Map<string, SiteObject[]>();
    for (const o of items) {
      if (o.kind !== 'window') continue;
      const sill = o.baseHeight ?? (typeof o.metadata?.sill === 'number' ? o.metadata.sill : undefined);
      const sig = [
        o.name,
        f(o.width),
        o.height !== undefined ? f(o.height) : '',
        sill !== undefined ? f(sill) : '',
        o.color ?? '',
      ].join('|');
      const g = winGroups.get(sig);
      if (g) g.push(o);
      else winGroups.set(sig, [o]);
    }

    for (const group of winGroups.values()) {
      if (group.length < 2) continue;
      const sample = group[0];
      const others = items.filter(x => !group.includes(x));
      const offs = group.map(o => o.offset ?? blen / 2).sort((a, c) => a - c);

      let minGap = Infinity;
      for (let i = 1; i < offs.length; i++) {
        const g = offs[i] - offs[i - 1];
        if (g > 0.25 && g < minGap) minGap = g;
      }
      if (!Number.isFinite(minGap) || minGap < 0.5) continue;

      const baseCount = Math.round(usable / minGap);
      const candidates = [baseCount, baseCount - 1, baseCount + 1].filter(c => c >= group.length && c >= 2);

      let matchedBay: number | null = null;
      for (const count of candidates) {
        const step = usable / count;
        if (step < 0.5) continue;
        const usedSlots = new Set<number>();
        let ok = true;
        for (const off of offs) {
          const k = Math.round((off - MARGIN) / step - 0.5);
          if (k < 0 || k >= count || usedSlots.has(k)) {
            ok = false;
            break;
          }
          const expected = MARGIN + (k + 0.5) * step;
          if (Math.abs(off - expected) > 0.09) {
            ok = false;
            break;
          }
          usedSlots.add(k);
        }
        if (!ok) continue;

        // Every skipped lattice slot must genuinely be blocked by a door/other opening on this barrier
        for (let k = 0; k < count; k++) {
          if (usedSlots.has(k)) continue;
          const expected = MARGIN + (k + 0.5) * step;
          const blocked = others.some(other => {
            const oOff = other.offset ?? blen / 2;
            return Math.abs(oOff - expected) < (other.width + sample.width) / 2 + 0.45;
          });
          if (!blocked) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;

        // Choose a bay spacing that compiles to the exact same slot count: Math.floor(usable / bay) === count
        let bay = Number((usable / (count + 0.02)).toFixed(2));
        if (bay < 0.5) bay = 0.5;
        let guard = 0;
        while (Math.floor(usable / bay) < count && bay > 0.5 && guard++ < 20) {
          bay = Number((bay - 0.01).toFixed(2));
        }
        while (Math.floor(usable / bay) > count && guard++ < 40) {
          bay = Number((bay + 0.005).toFixed(3));
        }
        if (Math.floor(usable / bay) === count) {
          matchedBay = bay;
          break;
        }
      }

      if (matchedBay !== null) {
        const sill =
          sample.baseHeight ?? (typeof sample.metadata?.sill === 'number' ? sample.metadata.sill : undefined);
        bayWindows.push({
          barrierId: b.id,
          name: sample.name,
          bay: matchedBay,
          width: sample.width,
          height: sample.height,
          sill,
          color: sample.color,
        });
        for (const o of group) collapsedIds.add(o.id);
      }
    }
  }

  const singleOpenings = openingObjs.filter(o => !collapsedIds.has(o.id));
  return { singleOpenings, bayWindows };
}

function formatRoofSection(sec: RoofSection, f: (n: number) => string, pt: (p: Point) => string): string | null {
  if (!sec.footprint?.length) return null;
  const shape = sec.shape ?? 'pitched';
  const poly = openRing(sec.footprint).map(pt).join(' ');
  const mat = sec.material ? ` material ${sec.material}` : '';
  const col = sec.color ? ` color ${esc(sec.color)}` : '';
  if (Math.abs(sec.peak - sec.eave) < 0.02) {
    return `  deck polygon ${poly} eave ${f(sec.eave)}m${mat}${col}`;
  }
  if (shape === 'dome' || shape === 'onion') {
    return `  ${shape} polygon ${poly} eave ${f(sec.eave)}m peak ${f(sec.peak)}m${mat}${col}`;
  }
  if (shape === 'skillion') {
    const ridge = sec.ridge ? ` ridge ${pt(sec.ridge[0])} ${pt(sec.ridge[1])}` : '';
    return `  skillion polygon ${poly}${ridge} eave ${f(sec.eave)}m peak ${f(sec.peak)}m${mat}${col}`;
  }
  const ridge = sec.ridge ? ` ridge ${pt(sec.ridge[0])} ${pt(sec.ridge[1])}` : '';
  return `  section polygon ${poly}${ridge} eave ${f(sec.eave)}m peak ${f(sec.peak)}m${mat}${col}`;
}

/** Decompile an existing ProjectDocument into readable, DRY, re-compilable Kerros DSL. */
export function projectToDsl(project: ProjectDocument, options: DslDecompileOptions = {}): string {
  const p = options.precision ?? 3;
  const f = (n: number) => fmt(n, p);
  const pt = (point: Point) => `(${f(point[0])}, ${f(point[1])})`;
  const lines: string[] = [];

  const buildingKeys = new Map<string, string>();
  const usedBuildings = new Set<string>();
  for (const b of project.buildings) {
    buildingKeys.set(b.id, uniqueSlug(b.name || b.id, 'bldg', usedBuildings));
  }

  const floorKeys = new Map<string, string>();
  const usedFloors = new Set<string>();
  for (const fl of project.floors) {
    floorKeys.set(fl.id, uniqueSlug(fl.name || fl.id, 'floor', usedFloors));
  }

  // Project header
  lines.push(`project ${esc(project.name)} {`);
  const [lng, lat, bearing] = project.origin;
  lines.push(
    bearing ? `  origin (${fmt(lng, 6)}, ${fmt(lat, 6)}, ${f(bearing)})` : `  origin (${fmt(lng, 6)}, ${fmt(lat, 6)})`,
  );
  if (project.datum && project.datum !== 'Site ground level = 0 m') {
    lines.push(`  datum ${esc(project.datum)}`);
  }
  if (project.description && project.description !== project.name) {
    lines.push(`  description ${esc(project.description)}`);
  }
  if (project.initialFloorId === null) {
    lines.push('  initial site');
  } else if (project.initialFloorId && floorKeys.has(project.initialFloorId)) {
    lines.push(`  initial ${floorKeys.get(project.initialFloorId)}`);
  }
  lines.push('}');
  lines.push('');

  // Buildings
  for (const b of project.buildings) {
    const key = buildingKeys.get(b.id)!;
    const ext = b.exteriorPreset ? ` exterior ${b.exteriorPreset}` : '';
    const src =
      b.sourceId !== undefined
        ? ` source ${typeof b.sourceId === 'number' ? b.sourceId : esc(String(b.sourceId))}`
        : '';
    const metaEntries = b.metadata
      ? Object.entries(b.metadata).filter(([, v]) => typeof v === 'string' || typeof v === 'number')
      : [];
    if (metaEntries.length || b.parts?.length) {
      lines.push(`building ${key} ${esc(b.name)}${ext}${src} {`);
      if (metaEntries.length) {
        const pairs = metaEntries.map(([k, v]) => `${k} ${typeof v === 'number' ? v : esc(String(v))}`).join(' ');
        lines.push(`  meta ${pairs}`);
      }
      for (const part of b.parts ?? []) {
        const pKey = slug(part.id.replace(/^bp:/, ''), 'part');
        const poly = openRing(part.footprint)
          .map(point => pt(point))
          .join(' ');
        const mat = part.material ? ` material ${part.material}` : '';
        const col = part.color ? ` color ${esc(part.color)}` : '';
        lines.push(
          `  part ${pKey} ${esc(part.name)} polygon ${poly} base ${f(part.base)}m height ${f(part.height)}m${mat}${col}`,
        );
      }
      lines.push('}');
    } else {
      lines.push(`building ${key} ${esc(b.name)}${ext}${src}`);
    }
  }
  if (project.buildings.length) lines.push('');

  // Pre-group barriers, virtual boundaries, and objects per floor for O(1) lookup and cross-floor deduplication
  const barriersByFloor = new Map<string | null, Barrier[]>();
  const vbsByFloor = new Map<string | null, NonNullable<ProjectDocument['virtualBoundaries']>>();
  const objsByFloor = new Map<string | null, SiteObject[]>();
  const pushMap = <T>(m: Map<string | null, T[]>, k: string | null, v: T) => {
    const arr = m.get(k);
    if (arr) arr.push(v);
    else m.set(k, [v]);
  };
  for (const b of project.barriers) pushMap(barriersByFloor, b.floorId, b);
  for (const vb of project.virtualBoundaries ?? []) pushMap(vbsByFloor, vb.floorId, vb);
  for (const o of project.objects) pushMap(objsByFloor, o.floorId, o);

  // Pre-compress bay windows per floor so both templates and single floors reuse identical bay specs
  const openingsByFloor = new Map<string | null, { singleOpenings: SiteObject[]; bayWindows: BayWindowSpec[] }>();
  for (const fid of [null, ...project.floors.map(fl => fl.id)]) {
    const fb = barriersByFloor.get(fid) ?? [];
    const fo = (objsByFloor.get(fid) ?? []).filter(o => isOpening(o.kind));
    openingsByFloor.set(fid, compressFloorOpenings(project, fb, fo, f));
  }

  // Automatic cross-floor template extraction per building (shell walls, floorplate+holes, bay windows, interior grid)
  const usedTemplates = new Set<string>();
  const templateLines: string[] = [];
  const floorShellUse = new Map<string, { tpl: string; wallH: number; wallKeyById: Map<string, string> }>();
  const floorPlateUse = new Map<string, { tpl: string; roomObjId: string; roomName: string; spaceKey: string }>();
  const floorWinUse = new Map<string, { tpl: string }>();
  const floorGridUse = new Map<string, { tpl: string; colH: number; mountH: number; objIds: Set<string> }>();

  const isGridItem = (o: SiteObject) =>
    (o.kind === 'fixture' && o.model === 'column') || (o.kind === 'light' && !!o.light);

  for (const b of project.buildings) {
    const bFloors = project.floors.filter(fl => fl.buildingId === b.id);
    if (bFloors.length < 2) continue;
    const bKey = buildingKeys.get(b.id)!;

    // 1. Repeated exterior/courtyard wall shells across floors
    const shellGroups = new Map<string, { flId: string; wallH: number; barriers: Barrier[] }[]>();
    for (const fl of bFloors) {
      const fb = barriersByFloor.get(fl.id) ?? [];
      if (fb.length < 3) continue;
      const firstH = fb[0].height;
      if (firstH <= 0 || !fb.every(br => Math.abs(br.height - firstH) < 0.01)) continue;
      const sig = fb
        .map(br => {
          const [a, z] = barrierEnds(project, br);
          return `${br.kind}|${pt(a)}|${pt(z)}|${f(br.thickness)}|${br.material ?? ''}|${br.color ?? ''}`;
        })
        .join(';');
      const list = shellGroups.get(sig);
      if (list) list.push({ flId: fl.id, wallH: firstH, barriers: fb });
      else shellGroups.set(sig, [{ flId: fl.id, wallH: firstH, barriers: fb }]);
    }
    for (const group of shellGroups.values()) {
      if (group.length < 2) continue;
      const tpl = uniqueSlug(`${bKey}_shell`, 'tpl_shell', usedTemplates);
      const sample = group[0].barriers;
      templateLines.push(`template ${tpl}(id, wall_h) {`);
      sample.forEach((br, idx) => {
        const [a, z] = barrierEnds(project, br);
        const extras: string[] = [];
        if (Math.abs(br.thickness - (br.kind === 'fence' ? 0.1 : 0.2)) > 0.005)
          extras.push(`thickness ${f(br.thickness)}m`);
        extras.push('height wall_h');
        if (br.material) extras.push(`material ${br.material}`);
        if (br.color) extras.push(`color ${esc(br.color)}`);
        templateLines.push(`  ${br.kind} "{id}_e${idx}" ${pt(a)} ${pt(z)} ${extras.join(' ')}`);
      });
      templateLines.push('}');
      templateLines.push('');
      for (const entry of group) {
        const flKey = floorKeys.get(entry.flId)!;
        const wallKeyById = new Map<string, string>();
        entry.barriers.forEach((br, idx) => wallKeyById.set(br.id, `${flKey}_e${idx}`));
        floorShellUse.set(entry.flId, { tpl, wallH: entry.wallH, wallKeyById });
      }
    }

    // 2. Repeated independent floorplate polygons & courtyard holes across floors
    const plateGroups = new Map<string, { flId: string; room: SiteObject; body: string[] }[]>();
    for (const fl of bFloors) {
      const areas = (objsByFloor.get(fl.id) ?? []).filter(o => isArea(o.kind));
      if (areas.length !== 1) continue;
      const o = areas[0];
      if (o.geometry?.mode === 'boundaries' || o.slope) continue;
      const outer = o.rings?.[0];
      if (!outer || outer.length < 3) continue;
      const holes = (o.rings ?? []).slice(1);
      if (openRing(outer).length < 5 && holes.length === 0) continue;
      const parts: string[] = [`room "{id}_room" "{label}" polygon ${openRing(outer).map(pt).join(' ')} independent`];
      if (o.kind !== 'room') parts.push(`kind ${o.kind}`);
      if (o.material) parts.push(`material ${o.material}`);
      if (o.color) parts.push(`color ${esc(o.color)}`);
      if (o.ceilingHeight !== undefined) parts.push(`ceiling ${f(o.ceilingHeight)}m`);
      if (o.category) parts.push(`category ${esc(o.category)}`);
      if (o.ambience)
        parts.push(`ambience ${o.ambience.preset}${o.ambience.level !== undefined ? ` ${f(o.ambience.level)}` : ''}`);
      const body = [`  ${parts.join(' ')}`];
      for (const hole of holes) {
        if (hole.length >= 3) body.push(`  hole in "{id}_room" polygon ${openRing(hole).map(pt).join(' ')}`);
      }
      const sig = body.join('\n');
      const list = plateGroups.get(sig);
      if (list) list.push({ flId: fl.id, room: o, body });
      else plateGroups.set(sig, [{ flId: fl.id, room: o, body }]);
    }
    for (const group of plateGroups.values()) {
      if (group.length < 2) continue;
      const tpl = uniqueSlug(`${bKey}_floorplate`, 'tpl_plate', usedTemplates);
      templateLines.push(`template ${tpl}(id, label) {`);
      templateLines.push(...group[0].body);
      templateLines.push('}');
      templateLines.push('');
      for (const entry of group) {
        const flKey = floorKeys.get(entry.flId)!;
        floorPlateUse.set(entry.flId, {
          tpl,
          roomObjId: entry.room.id,
          roomName: entry.room.name,
          spaceKey: `${flKey}_room`,
        });
      }
    }

    // 3. Repeated bay-window rhythms across floors using shell templates
    const winGroups = new Map<string, { flId: string; body: string[] }[]>();
    for (const fl of bFloors) {
      const shell = floorShellUse.get(fl.id);
      if (!shell) continue;
      const flKey = floorKeys.get(fl.id)!;
      const bays = openingsByFloor.get(fl.id)?.bayWindows ?? [];
      if (bays.length < 2) continue;
      const body: string[] = [];
      let allMapped = true;
      for (const bw of bays) {
        const wk = shell.wallKeyById.get(bw.barrierId);
        if (!wk || !wk.startsWith(`${flKey}_`)) {
          allMapped = false;
          break;
        }
        const suffix = wk.slice(flKey.length);
        const clauses = [`windows ${esc(bw.name)} on "{id}${suffix}" bay ${f(bw.bay)}m width ${f(bw.width)}m`];
        if (bw.height !== undefined) clauses.push(`height ${f(bw.height)}m`);
        if (bw.sill !== undefined) clauses.push(`sill ${f(bw.sill)}m`);
        if (bw.color) clauses.push(`color ${esc(bw.color)}`);
        body.push(`  ${clauses.join(' ')}`);
      }
      if (!allMapped) continue;
      const sig = body.join('\n');
      const list = winGroups.get(sig);
      if (list) list.push({ flId: fl.id, body });
      else winGroups.set(sig, [{ flId: fl.id, body }]);
    }
    for (const group of winGroups.values()) {
      if (group.length < 2) continue;
      const tpl = uniqueSlug(`${bKey}_windows`, 'tpl_win', usedTemplates);
      templateLines.push(`template ${tpl}(id) {`);
      templateLines.push(...group[0].body);
      templateLines.push('}');
      templateLines.push('');
      for (const entry of group) floorWinUse.set(entry.flId, { tpl });
    }

    // 4. Repeated structural column & ceiling luminaire grids across floors
    const gridGroups = new Map<
      string,
      { flId: string; colH: number; mountH: number; items: SiteObject[]; body: string[] }[]
    >();
    for (const fl of bFloors) {
      const gridItems = (objsByFloor.get(fl.id) ?? []).filter(isGridItem);
      if (gridItems.length < 3) continue;
      const cols = gridItems.filter(o => o.kind === 'fixture');
      const lights = gridItems.filter(o => o.kind === 'light');
      const colH = cols[0]?.height ?? 3;
      const mountH = lights[0]?.light?.mountHeight ?? 2.8;
      if (!cols.every(c => Math.abs((c.height ?? 3) - colH) < 0.01)) continue;
      if (!lights.every(l => Math.abs((l.light?.mountHeight ?? 2.8) - mountH) < 0.01)) continue;
      const body: string[] = [];
      let ci = 0;
      let li = 0;
      for (const o of gridItems) {
        if (o.kind === 'fixture') {
          const parts = [
            `fixture column "{id}_col_${ci++}" ${esc(o.name)} at ${pt(o.position)} size ${f(o.width)}m x ${f(o.depth)}m height col_h`,
          ];
          if (o.rotation) parts.push(`rotation ${f(o.rotation)}`);
          if (o.material) parts.push(`material ${o.material}`);
          if (o.color) parts.push(`color ${esc(o.color)}`);
          body.push(`  ${parts.join(' ')}`);
        } else if (o.light) {
          const parts = [
            `object light "{id}_lgt_${li++}" ${esc(o.name)} at ${pt(o.position)} size ${f(o.width)}m x ${f(o.depth)}m kelvin ${f(o.light.kelvin)} intensity ${f(o.light.intensity)} range ${f(o.light.range)}m mount mount_h`,
          ];
          body.push(`  ${parts.join(' ')}`);
        }
      }
      const sig = body.join('\n');
      const list = gridGroups.get(sig);
      if (list) list.push({ flId: fl.id, colH, mountH, items: gridItems, body });
      else gridGroups.set(sig, [{ flId: fl.id, colH, mountH, items: gridItems, body }]);
    }
    for (const group of gridGroups.values()) {
      if (group.length < 2) continue;
      const tpl = uniqueSlug(`${bKey}_interior`, 'tpl_int', usedTemplates);
      templateLines.push(`template ${tpl}(id, col_h, mount_h) {`);
      templateLines.push(...group[0].body);
      templateLines.push('}');
      templateLines.push('');
      for (const entry of group) {
        floorGridUse.set(entry.flId, {
          tpl,
          colH: entry.colH,
          mountH: entry.mountH,
          objIds: new Set(entry.items.map(x => x.id)),
        });
      }
    }
  }

  if (templateLines.length) lines.push(...templateLines);

  const spaceKeys = new Map<string, string>();
  const openingKeys = new Map<string, string>();
  const usedGlobalSpaces = new Set<string>();

  const emitFloorContents = (floorId: string | null) => {
    const flKey = floorId !== null ? floorKeys.get(floorId)! : 'site';
    const usedWalls = new Set<string>();
    const wallKeyById = new Map<string, string>();

    const floorBarriers = barriersByFloor.get(floorId) ?? [];
    const floorVbs = vbsByFloor.get(floorId) ?? [];
    const floorObjects = objsByFloor.get(floorId) ?? [];

    const shellUse = floorId !== null ? floorShellUse.get(floorId) : undefined;
    if (shellUse) {
      lines.push(`  use ${shellUse.tpl}(${esc(flKey)}, ${f(shellUse.wallH)}m)`);
      for (const [bid, wk] of shellUse.wallKeyById) wallKeyById.set(bid, wk);
    } else {
      for (const b of floorBarriers) {
        const [a, z] = barrierEnds(project, b);
        const wKey = uniqueSlug(b.name || b.id, b.kind, usedWalls);
        wallKeyById.set(b.id, wKey);
        const extras: string[] = [];
        if (Math.abs(b.thickness - (b.kind === 'fence' ? 0.1 : 0.2)) > 0.005)
          extras.push(`thickness ${f(b.thickness)}m`);
        if (b.height > 0) extras.push(`height ${f(b.height)}m`);
        if (b.material) extras.push(`material ${b.material}`);
        if (b.color) extras.push(`color ${esc(b.color)}`);
        lines.push(`  ${b.kind} ${wKey} ${pt(a)} ${pt(z)}${extras.length ? ` ${extras.join(' ')}` : ''}`);
      }
    }

    for (const vb of floorVbs) {
      const [a, z] = barrierEnds(project, vb);
      lines.push(`  boundary ${pt(a)} ${pt(z)}`);
    }

    const areaObjs = floorObjects.filter(o => isArea(o.kind));
    const verticalObjs = floorObjects.filter(o => o.kind === 'stairs' || o.kind === 'elevator');
    const gridUse = floorId !== null ? floorGridUse.get(floorId) : undefined;
    const otherObjs = floorObjects.filter(
      o =>
        !isArea(o.kind) &&
        !isOpening(o.kind) &&
        o.kind !== 'stairs' &&
        o.kind !== 'elevator' &&
        !gridUse?.objIds.has(o.id),
    );
    const { singleOpenings, bayWindows } = openingsByFloor.get(floorId) ?? { singleOpenings: [], bayWindows: [] };

    if ((floorBarriers.length || floorVbs.length) && areaObjs.length) lines.push('');

    const plateUse = floorId !== null ? floorPlateUse.get(floorId) : undefined;
    for (const o of areaObjs) {
      if (plateUse && plateUse.roomObjId === o.id) {
        usedGlobalSpaces.add(plateUse.spaceKey);
        spaceKeys.set(o.id, plateUse.spaceKey);
        lines.push(`  use ${plateUse.tpl}(${esc(flKey)}, ${esc(plateUse.roomName)})`);
        continue;
      }
      const rKey = uniqueSlug(o.name || o.id, o.kind, usedGlobalSpaces);
      spaceKeys.set(o.id, rKey);
      const outer = o.rings?.[0];
      const parts: string[] = [`room ${rKey} ${esc(o.name)}`];
      if (o.geometry?.mode === 'boundaries') {
        parts.push(`enclose ${pt(o.position)}`);
      } else {
        const rect = outer ? isAxisAlignedRect(outer) : null;
        if (rect) {
          parts.push(`at (${f(rect.x)}, ${f(rect.y)}) size ${f(rect.w)}m x ${f(rect.d)}m`);
        } else if (outer && outer.length >= 3) {
          parts.push(`polygon ${openRing(outer).map(pt).join(' ')}`);
        } else {
          parts.push(
            `at (${f(o.position[0] - o.width / 2)}, ${f(o.position[1] - o.depth / 2)}) size ${f(o.width)}m x ${f(o.depth)}m`,
          );
        }
        parts.push('independent');
      }
      if (o.kind !== 'room') parts.push(`kind ${o.kind}`);
      if (o.material) parts.push(`material ${o.material}`);
      if (o.color) parts.push(`color ${esc(o.color)}`);
      if (o.ceilingHeight !== undefined) parts.push(`ceiling ${f(o.ceilingHeight)}m`);
      if (o.category) parts.push(`category ${esc(o.category)}`);
      if (o.ambience)
        parts.push(`ambience ${o.ambience.preset}${o.ambience.level !== undefined ? ` ${f(o.ambience.level)}` : ''}`);
      lines.push(`  ${parts.join(' ')}`);

      // Holes
      for (const hole of (o.rings ?? []).slice(1)) {
        const hRect = isAxisAlignedRect(hole);
        if (hRect) {
          lines.push(`  hole in ${rKey} at (${f(hRect.x)}, ${f(hRect.y)}) size ${f(hRect.w)}m x ${f(hRect.d)}m`);
        } else if (hole.length >= 3) {
          lines.push(`  hole in ${rKey} polygon ${openRing(hole).map(pt).join(' ')}`);
        }
      }
      // Slope
      if (o.slope) {
        lines.push(
          `  slope on ${rKey} from ${pt(o.slope.axis[0])} ${f(o.slope.high)}m to ${pt(o.slope.axis[1])} ${f(o.slope.low)}m`,
        );
      }
    }

    const winUse = floorId !== null ? floorWinUse.get(floorId) : undefined;
    if (singleOpenings.length || bayWindows.length) lines.push('');
    const usedOpenings = new Set<string>();
    const barrierById = new Map(floorBarriers.map(b => [b.id, b]));
    for (const o of singleOpenings) {
      if (!o.barrierId) continue;
      const wKey = wallKeyById.get(o.barrierId);
      const hostBarrier = barrierById.get(o.barrierId);
      if (!wKey || !hostBarrier) continue;
      const [ba, bb] = barrierEnds(project, hostBarrier);
      const blen = distance(ba, bb);
      const off = o.offset ?? blen / 2;
      const oKey = uniqueSlug(o.name || o.id, o.kind, usedOpenings);
      openingKeys.set(o.id, oKey);
      const parts: string[] = [
        `${o.kind} ${oKey} ${esc(o.name)} on ${wKey} at ${f(off)}m width ${f(o.width)}m height ${f(o.height)}m`,
      ];
      if (o.baseHeight !== undefined) parts.push(`sill ${f(o.baseHeight)}m`);
      if (o.color) parts.push(`color ${esc(o.color)}`);
      if (o.kind === 'door') {
        if (o.doorType) parts.push(`type ${o.doorType}`);
        if (o.doorHinge) parts.push(`hinge ${o.doorHinge}`);
        if (o.doorSwing !== undefined) parts.push(`swing ${o.doorSwing}`);
      }
      lines.push(`  ${parts.join(' ')}`);
    }

    if (winUse) {
      lines.push(`  use ${winUse.tpl}(${esc(flKey)})`);
    } else {
      for (const bw of bayWindows) {
        const wKey = wallKeyById.get(bw.barrierId);
        if (!wKey) continue;
        const clauses = [`windows ${esc(bw.name)} on ${wKey} bay ${f(bw.bay)}m width ${f(bw.width)}m`];
        if (bw.height !== undefined) clauses.push(`height ${f(bw.height)}m`);
        if (bw.sill !== undefined) clauses.push(`sill ${f(bw.sill)}m`);
        if (bw.color) clauses.push(`color ${esc(bw.color)}`);
        lines.push(`  ${clauses.join(' ')}`);
      }
    }

    if (verticalObjs.length) lines.push('');
    const usedVerts = new Set<string>();
    for (const o of verticalObjs) {
      const kw = o.kind === 'stairs' ? 'stair' : 'elevator';
      const vKey = uniqueSlug(o.name || o.id, kw, usedVerts);
      const parts: string[] = [
        `${kw} ${vKey} ${esc(o.name)} at ${pt(o.position)} size ${f(o.width)}m x ${f(o.depth)}m`,
      ];
      if (o.rotation) parts.push(`rotation ${f(o.rotation)}`);
      if (o.kind === 'stairs') {
        if (o.stairModel) parts.push(`model ${o.stairModel}`);
        if (o.travel) parts.push(`travel ${o.travel}`);
        if (o.wellGroup) parts.push(`well ${esc(o.wellGroup)}`);
      } else if (o.doorSides?.length) {
        parts.push(`doors [${o.doorSides.join(', ')}]`);
      }
      if (o.servedFloorIds?.length) {
        const served = o.servedFloorIds.map(fid => floorKeys.get(fid)).filter(Boolean);
        if (served.length) parts.push(`serves [${served.join(', ')}]`);
      }
      lines.push(`  ${parts.join(' ')}`);
    }

    if (gridUse || otherObjs.length) lines.push('');
    if (gridUse) {
      lines.push(`  use ${gridUse.tpl}(${esc(flKey)}, ${f(gridUse.colH)}m, ${f(gridUse.mountH)}m)`);
    }
    const usedOthers = new Set<string>();
    for (const o of otherObjs) {
      const oKey = uniqueSlug(o.name || o.id, o.kind, usedOthers);
      const parts: string[] = [
        `object ${o.kind} ${oKey} ${esc(o.name)} at ${pt(o.position)} size ${f(o.width)}m x ${f(o.depth)}m`,
      ];
      if (o.height) parts.push(`height ${f(o.height)}m`);
      if (o.baseHeight !== undefined) parts.push(`base ${f(o.baseHeight)}m`);
      if (o.rotation) parts.push(`rotation ${f(o.rotation)}`);
      if (o.model) parts.push(`model ${o.model}`);
      if (o.material) parts.push(`material ${o.material}`);
      if (o.color) parts.push(`color ${esc(o.color)}`);
      if (o.category) parts.push(`category ${esc(o.category)}`);
      if (o.symbol) parts.push(`symbol ${o.symbol}`);
      if (o.coverageRange !== undefined) parts.push(`range ${f(o.coverageRange)}m`);
      if (o.coverageAngle !== undefined) parts.push(`fov ${f(o.coverageAngle)}`);
      if (o.light) {
        parts.push(`kelvin ${f(o.light.kelvin)} intensity ${f(o.light.intensity)} range ${f(o.light.range)}m`);
        if (o.light.mountHeight !== undefined) parts.push(`mount ${f(o.light.mountHeight)}m`);
      }
      lines.push(`  ${parts.join(' ')}`);
    }
  };

  // Emit each floor in elevation order
  const sortedFloors = [...project.floors].sort((a, b) => a.elevation - b.elevation);
  for (const fl of sortedFloors) {
    const key = floorKeys.get(fl.id)!;
    const bKey = buildingKeys.get(fl.buildingId);
    const header: string[] = [`floor ${key} ${esc(fl.name)} elevation ${f(fl.elevation)}m height ${f(fl.height)}m`];
    if (project.buildings.length > 1 && bKey) header.push(`building ${bKey}`);
    if (fl.mezzanine) header.push('mezzanine');
    if (fl.code) header.push(`code ${esc(fl.code)}`);
    if (fl.light) {
      header.push(
        `light ${f(fl.light.kelvin)} ${f(fl.light.level)}${fl.light.tint ? ` tint ${esc(fl.light.tint)}` : ''}`,
      );
    }
    if (fl.ambience) {
      header.push(`ambience ${fl.ambience.preset}${fl.ambience.level !== undefined ? ` ${f(fl.ambience.level)}` : ''}`);
    }
    lines.push(`${header.join(' ')} {`);
    emitFloorContents(fl.id);
    lines.push('}');
    lines.push('');
  }

  // Roofs
  for (const b of project.buildings) {
    if (!b.roof?.sections?.length) continue;
    const bKey = buildingKeys.get(b.id)!;
    const flKey = b.roof.floorId ? floorKeys.get(b.roof.floorId) : undefined;
    const flClause = flKey ? ` floor ${flKey}` : '';
    const colClause = b.roof.color ? ` color ${esc(b.roof.color)}` : '';
    const secLines = b.roof.sections.map(s => formatRoofSection(s, f, pt)).filter((s): s is string => !!s);
    if (!secLines.length) continue;
    lines.push(`roof on ${bKey}${flClause}${colClause} {`);
    lines.push(...secLines);
    lines.push('}');
    lines.push('');
  }

  // Outdoor site items, if any
  const hasSiteItems =
    (barriersByFloor.get(null)?.length ?? 0) > 0 ||
    (vbsByFloor.get(null)?.length ?? 0) > 0 ||
    (objsByFloor.get(null)?.length ?? 0) > 0;
  if (hasSiteItems) {
    lines.push('site {');
    emitFloorContents(null);
    lines.push('}');
    lines.push('');
  }

  // Zones
  if (project.zones?.length) {
    const usedZones = new Set<string>();
    const zoneKeys = new Map<string, string>();
    for (const z of project.zones) zoneKeys.set(z.id, uniqueSlug(z.name || z.id, 'zone', usedZones));
    for (const z of project.zones) {
      const zKey = zoneKeys.get(z.id)!;
      const parts: string[] = [`zone ${zKey} ${esc(z.name)}`];
      const sp = z.spaceIds.map(id => spaceKeys.get(id)).filter(Boolean);
      if (sp.length) parts.push(`spaces [${sp.join(', ')}]`);
      const ch = (z.childZoneIds ?? []).map(id => zoneKeys.get(id)).filter(Boolean);
      if (ch.length) parts.push(`zones [${ch.join(', ')}]`);
      if (z.purpose) parts.push(`purpose ${esc(z.purpose)}`);
      if (z.connects) parts.push(`connects ${z.connects}`);
      lines.push(parts.join(' '));
    }
    lines.push('');
  }

  // Explicit non-inferred portals (those with custom passage/attests/name or without opening)
  const customPortals = (project.portals ?? []).filter(
    ptl => (ptl.passage && ptl.passage !== 'both') || (ptl.attests && ptl.attests !== 'assumed') || ptl.name,
  );
  if (customPortals.length) {
    for (const ptl of customPortals) {
      const a = spaceKeys.get(ptl.a);
      const b = spaceKeys.get(ptl.b);
      if (!a || !b) continue;
      const op = ptl.passage === 'a-to-b' ? '->' : '<->';
      const parts = [`portal ${ptl.name ? `${esc(ptl.name)} ` : ''}${a} ${op} ${b}`];
      if (ptl.openingId && openingKeys.has(ptl.openingId)) parts.push(`via ${openingKeys.get(ptl.openingId)}`);
      if (ptl.attests) parts.push(`attests ${ptl.attests}`);
      lines.push(parts.join(' '));
    }
    lines.push('');
  }

  return `${lines.join('\n').trimEnd()}\n`;
}

/** Starter DSL templates for quick drafting in Code Mode and MCP examples. */
export const DSL_TEMPLATES: Record<string, { label: string; source: string }> = {
  apartment: {
    label: 'Two-bedroom apartment',
    source: `project "Helsinki Apartment" {
  origin (24.938, 60.169)
}

floor ground "Ground floor" elevation 0m height 3.0m {
  room living "Living Room" at (0, 0) size 5.5m x 4.5m material oak
  room kitchen "Kitchen" right-of living size 3.5m x 4.5m separated-by boundary material tile
  room hall "Entry Hall" above living align start size 6.5m x 2.0m material tile
  room bath "Bathroom" right-of hall size 2.5m x 2.0m material tile
  room bed1 "Master Bedroom" above hall align start size 4.5m x 3.5m material oak
  room bed2 "Bedroom 2" right-of bed1 size 4.5m x 3.5m material oak

  # Entry and interior doors
  door entry "Front Door" on hall.west at 50% width 0.95m swing in
  door d_living on living.north at 35% width 0.9m swing in
  door d_bath on bath.west at 50% width 0.85m swing out
  door d_bed1 on bed1.south at 30% width 0.85m swing in
  door d_bed2 on bed2.south at 25% width 0.85m swing in

  # Daylight windows
  window w1 on living.south at 50% width 2.4m sill 0.8m
  window w2 on kitchen.south at 50% width 1.6m sill 1.0m
  window w3 on bed1.north at 50% width 1.6m sill 0.9m
  window w4 on bed2.north at 50% width 1.6m sill 0.9m
}
`,
  },
  office: {
    label: 'Two-storey office',
    source: `project "Tech Hub Office" {
  origin (24.938, 60.169)
}

floor ground "Ground Floor" elevation 0m height 3.5m {
  room lobby "Reception" at (0, 0) size 6m x 5m material terrazzo
  room open_work "Open Workspace" right-of lobby size 10m x 5m separated-by boundary material carpet
  room cafe "Break Lounge" above lobby align start size 6m x 4m separated-by boundary material oak
  room meeting_a "Meeting A" right-of cafe size 5m x 4m material carpet
  room meeting_b "Meeting B" right-of meeting_a size 5m x 4m material carpet

  door main_entry "Main Entrance" on lobby.south at 50% width 1.6m type double swing in
  door d_ma on meeting_a.south at 50% width 0.9m swing in
  door d_mb on meeting_b.south at 50% width 0.9m swing in

  window w_s1 on open_work.south at 30% width 2.8m
  window w_s2 on open_work.south at 70% width 2.8m

  stair core_stair "Main Stair" at (14.5, 2.0) size 2.4m x 3.6m model switchback serves [ground, upper]
  elevator core_lift "Lift" at (1.5, 2.0) size 2.2m x 2.2m doors [front] serves [ground, upper]
  object camera cam1 "Lobby Cam" at (0.5, 4.5) rotation -45 range 10m fov 80
}

floor upper "Level 2" elevation 3.5m height 3.2m {
  room gallery "Upper Landing" at (0, 0) size 16m x 4m material oak
  for i in 1..4 {
    room "office_{i}" "Office {i}" at ((i - 1) * 4m, 4m) size 4m x 5m material carpet
    door "d_office_{i}" on "office_{i}".south at 50% width 0.9m swing in
  }
}

zone public_zone "Public Area" spaces [lobby, cafe] purpose "access"
`,
  },
  studio: {
    label: 'Open-plan loft',
    source: `project "Open Loft" {
  origin (24.938, 60.169)
}

floor loft "Loft" elevation 0m height 3.4m {
  room main "Studio" at (0, 0) size 8m x 6m material oak
  room nook "Kitchenette" right-of main align start size 3m x 4m separated-by boundary material tile
  room bath "Bath" above nook size 3m x 2m material tile

  door front "Entry" on main.west at 50% width 0.95m swing in
  door bath_d "Bath Door" on bath.west at 50% width 0.85m swing out
  window w1 on main.south at 35% width 2.2m
  window w2 on main.south at 75% width 2.2m
}
`,
  },
};
