import { barrierEnds, distance, openRing } from '../model/geometry';
import { isArea, isOpening, type Point, type ProjectDocument, type Ring } from '../model/types';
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

/** Decompile an existing ProjectDocument into readable, re-compilable Kerros DSL. */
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
    lines.push(`building ${key} ${esc(b.name)}${ext}`);
  }
  if (project.buildings.length) lines.push('');

  const spaceKeys = new Map<string, string>();
  const openingKeys = new Map<string, string>();
  const usedGlobalSpaces = new Set<string>();

  const emitFloorContents = (floorId: string | null) => {
    const usedWalls = new Set<string>();
    const wallKeyById = new Map<string, string>();

    const floorBarriers = project.barriers.filter(b => b.floorId === floorId);
    const floorVbs = (project.virtualBoundaries ?? []).filter(v => v.floorId === floorId);
    const floorObjects = project.objects.filter(o => o.floorId === floorId);

    for (const b of floorBarriers) {
      const [a, z] = barrierEnds(project, b);
      const wKey = uniqueSlug(b.name || b.id, b.kind, usedWalls);
      wallKeyById.set(b.id, wKey);
      const extras: string[] = [];
      if (Math.abs(b.thickness - (b.kind === 'fence' ? 0.1 : 0.2)) > 0.005) extras.push(`thickness ${f(b.thickness)}m`);
      if (b.height > 0) extras.push(`height ${f(b.height)}m`);
      if (b.material) extras.push(`material ${b.material}`);
      if (b.color) extras.push(`color ${esc(b.color)}`);
      lines.push(`  ${b.kind} ${wKey} ${pt(a)} ${pt(z)}${extras.length ? ' ' + extras.join(' ') : ''}`);
    }

    for (const vb of floorVbs) {
      const [a, z] = barrierEnds(project, vb);
      lines.push(`  boundary ${pt(a)} ${pt(z)}`);
    }

    const areaObjs = floorObjects.filter(o => isArea(o.kind));
    const openingObjs = floorObjects.filter(o => isOpening(o.kind));
    const verticalObjs = floorObjects.filter(o => o.kind === 'stairs' || o.kind === 'elevator');
    const otherObjs = floorObjects.filter(
      o => !isArea(o.kind) && !isOpening(o.kind) && o.kind !== 'stairs' && o.kind !== 'elevator',
    );

    if ((floorBarriers.length || floorVbs.length) && areaObjs.length) lines.push('');

    for (const o of areaObjs) {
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

    if (openingObjs.length) lines.push('');
    const usedOpenings = new Set<string>();
    for (const o of openingObjs) {
      if (!o.barrierId) continue;
      const wKey = wallKeyById.get(o.barrierId);
      const hostBarrier = floorBarriers.find(b => b.id === o.barrierId);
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
      if (o.kind === 'door') {
        if (o.doorType) parts.push(`type ${o.doorType}`);
        if (o.doorHinge) parts.push(`hinge ${o.doorHinge}`);
        if (o.doorSwing !== undefined) parts.push(`swing ${o.doorSwing}`);
      }
      lines.push(`  ${parts.join(' ')}`);
    }

    if (verticalObjs.length) lines.push('');
    const usedVerts = new Set<string>();
    for (const o of verticalObjs) {
      const kw = o.kind === 'stairs' ? 'stair' : 'elevator';
      const vKey = uniqueSlug(o.name || o.id, kw, usedVerts);
      spaceKeys.set(o.id, vKey);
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

    if (otherObjs.length) lines.push('');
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

  // Outdoor site items, if any
  const hasSiteItems =
    project.barriers.some(b => b.floorId === null) ||
    (project.virtualBoundaries ?? []).some(v => v.floorId === null) ||
    project.objects.some(o => o.floorId === null);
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
