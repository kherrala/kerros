import { barrierEnds, distance, footprint, objectArea, objectPosition, pointInRing } from '../model/geometry';
import { effectivePortals } from '../model/portals';
import { derivedGraph } from '../model/topology';
import { isArea, type Point, type ProjectDocument, type SiteObject } from '../model/types';
import type {
  FloorDescription,
  LintDiagnostic,
  LintOptions,
  ProjectDescription,
  SpaceDescription,
  VerticalDescription,
} from './types';

function boundsOf(o: SiteObject): { minX: number; minY: number; maxX: number; maxY: number } {
  const rings = footprint(o);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const ring of rings) {
    for (const [x, y] of ring) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minX)) {
    return {
      minX: o.position[0] - o.width / 2,
      minY: o.position[1] - o.depth / 2,
      maxX: o.position[0] + o.width / 2,
      maxY: o.position[1] + o.depth / 2,
    };
  }
  return {
    minX: Number(minX.toFixed(3)),
    minY: Number(minY.toFixed(3)),
    maxX: Number(maxX.toFixed(3)),
    maxY: Number(maxY.toFixed(3)),
  };
}

function buildAdjacency(project: ProjectDocument) {
  const areaIds = new Set(project.objects.filter(o => isArea(o.kind)).map(o => o.id));
  const adj = new Map<string, Set<string>>();
  for (const id of areaIds) adj.set(id, new Set());

  // Portals (both explicit and inferred door/virtual-boundary portals)
  for (const p of effectivePortals(project)) {
    if (p.passage === 'none') continue;
    if (adj.has(p.a) && adj.has(p.b)) {
      adj.get(p.a)!.add(p.b);
      adj.get(p.b)!.add(p.a);
    }
  }

  // Also fold in vertical connections from derivedGraph (stairs/elevators connecting spaces across floors)
  const graph = derivedGraph(project);
  const nodeToSpace = new Map<string, string>();
  for (const n of graph.nodes) {
    if (n.objectId && areaIds.has(n.objectId)) nodeToSpace.set(n.id, n.objectId);
  }
  // Map vertical transport objects to the area spaces they stand in on each served floor
  for (const v of project.objects) {
    if ((v.kind !== 'stairs' && v.kind !== 'elevator') || !v.servedFloorIds?.length) continue;
    const touched: string[] = [];
    for (const fid of v.servedFloorIds) {
      const hosting = project.objects.find(
        o => o.floorId === fid && isArea(o.kind) && o.rings?.[0] && pointInRing(v.position, o.rings[0]),
      );
      if (hosting) touched.push(hosting.id);
    }
    for (let i = 0; i < touched.length; i++) {
      for (let j = i + 1; j < touched.length; j++) {
        adj.get(touched[i])?.add(touched[j]);
        adj.get(touched[j])?.add(touched[i]);
      }
    }
  }
  for (const e of graph.edges) {
    const a = nodeToSpace.get(e.aId);
    const b = nodeToSpace.get(e.bId);
    if (a && b && a !== b) {
      adj.get(a)?.add(b);
      adj.get(b)?.add(a);
    }
  }

  return adj;
}

function connectedComponents(adj: Map<string, Set<string>>): string[][] {
  const seen = new Set<string>();
  const comps: string[][] = [];
  for (const id of adj.keys()) {
    if (seen.has(id)) continue;
    const comp: string[] = [];
    const queue = [id];
    seen.add(id);
    while (queue.length) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const next of adj.get(cur) ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    comps.push(comp);
  }
  comps.sort((a, b) => b.length - a.length);
  return comps;
}

/** Produce an image-free, structured semantic description of a Kerros project for humans and AI agents. */
export function describeProject(project: ProjectDocument): ProjectDescription {
  const adj = buildAdjacency(project);
  const comps = connectedComponents(adj);
  const zonesBySpace = new Map<string, string[]>();
  for (const z of project.zones ?? []) {
    for (const sid of z.spaceIds) {
      const list = zonesBySpace.get(sid) ?? [];
      list.push(z.name);
      zonesBySpace.set(sid, list);
    }
  }

  const sortedFloors = [...project.floors].sort((a, b) => a.elevation - b.elevation);
  let totalSpaces = 0;
  let totalAreaM2 = 0;

  const floors: FloorDescription[] = sortedFloors.map(fl => {
    const fObjs = project.objects.filter(o => o.floorId === fl.id);
    const areaObjs = fObjs.filter(o => isArea(o.kind));
    const spaces: SpaceDescription[] = areaObjs.map(o => {
      const areaM2 = Number(objectArea(o).toFixed(2));
      const pos = objectPosition(project, o);
      return {
        id: o.id,
        name: o.name,
        kind: o.kind,
        areaM2,
        bounds: boundsOf(o),
        center: [Number(pos[0].toFixed(3)), Number(pos[1].toFixed(3))],
        adjacentTo: [...(adj.get(o.id) ?? [])].sort(),
        zones: zonesBySpace.get(o.id) ?? [],
      };
    });
    const floorArea = Number(spaces.reduce((s, sp) => s + sp.areaM2, 0).toFixed(2));
    totalSpaces += spaces.length;
    totalAreaM2 += floorArea;
    return {
      id: fl.id,
      buildingId: fl.buildingId,
      name: fl.name,
      elevation: fl.elevation,
      height: fl.height,
      ...(fl.mezzanine ? { mezzanine: true } : {}),
      spaceCount: spaces.length,
      totalAreaM2: floorArea,
      wallCount: project.barriers.filter(b => b.floorId === fl.id).length,
      virtualBoundaryCount: (project.virtualBoundaries ?? []).filter(v => v.floorId === fl.id).length,
      doorCount: fObjs.filter(o => o.kind === 'door' || o.kind === 'gate').length,
      windowCount: fObjs.filter(o => o.kind === 'window').length,
      spaces,
    };
  });

  const vertical: VerticalDescription[] = project.objects
    .filter(o => o.kind === 'stairs' || o.kind === 'elevator')
    .map(o => ({
      id: o.id,
      name: o.name,
      kind: o.kind as 'stairs' | 'elevator',
      ...(o.stairModel ? { model: o.stairModel } : {}),
      ...(o.travel ? { travel: o.travel } : {}),
      servedFloorIds: o.servedFloorIds ?? (o.floorId ? [o.floorId] : []),
      position: [Number(o.position[0].toFixed(3)), Number(o.position[1].toFixed(3))],
    }));

  const isolatedSpaceIds = comps.length > 1 ? comps.slice(1).flat() : [];
  const roundedTotal = Number(totalAreaM2.toFixed(2));
  const floorBits = floors.map(f => `${f.name} (${f.spaceCount} spaces, ${f.totalAreaM2} m²)`).join('; ');
  const summary = `${project.name} — ${floors.length} floor(s), ${totalSpaces} space(s), ${roundedTotal} m²${floorBits ? `: ${floorBits}` : ''}`;

  return {
    id: project.id,
    name: project.name,
    origin: project.origin,
    buildingCount: project.buildings.length,
    floorCount: floors.length,
    spaceCount: totalSpaces,
    totalAreaM2: roundedTotal,
    portalCount: effectivePortals(project).length,
    zoneCount: project.zones?.length ?? 0,
    floors,
    vertical,
    zones: (project.zones ?? []).map(z => ({
      id: z.id,
      name: z.name,
      ...(z.purpose ? { purpose: z.purpose } : {}),
      ...(z.connects ? { connects: z.connects } : {}),
      spaceCount: z.spaceIds.length,
    })),
    reachability: {
      components: comps,
      isolatedSpaceIds,
    },
    summary,
  };
}

/** Non-blocking advisory lint checks for architectural soundness, reachability, clearance, and circulation. */
export function lintProject(project: ProjectDocument, options: LintOptions = {}): LintDiagnostic[] {
  const warnings: LintDiagnostic[] = [];
  const adj = buildAdjacency(project);
  const comps = connectedComponents(adj);
  const portals = effectivePortals(project);
  const doorsByFloor = new Map<string | null, SiteObject[]>();
  const openingsWithPortals = new Set(portals.map(p => p.openingId).filter(Boolean));

  for (const o of project.objects) {
    if (o.kind === 'door' || o.kind === 'gate') {
      const list = doorsByFloor.get(o.floorId) ?? [];
      list.push(o);
      doorsByFloor.set(o.floorId, list);
      if (o.kind === 'door' && o.width < 0.78) {
        warnings.push({
          severity: 'warning',
          code: 'W_NARROW_DOOR',
          message: `Door '${o.name}' is ${o.width.toFixed(2)} m wide (< 0.80 m accessibility minimum).`,
          entityId: o.id,
          floorId: o.floorId,
        });
      }
    }
  }

  // Empty floors & entrance checks
  for (const fl of project.floors) {
    const hasBarriers = project.barriers.some(b => b.floorId === fl.id);
    const spaces = project.objects.filter(o => o.floorId === fl.id && isArea(o.kind));
    if (!hasBarriers && !spaces.length) {
      warnings.push({
        severity: 'info',
        code: 'W_EMPTY_FLOOR',
        message: `Floor '${fl.name}' has no walls or spaces yet.`,
        floorId: fl.id,
      });
    }
  }

  // Isolated / unreachable rooms
  if (comps.length > 1) {
    const main = new Set(comps[0]);
    for (const comp of comps.slice(1)) {
      for (const sid of comp) {
        const obj = project.objects.find(o => o.id === sid);
        if (!obj || main.has(sid)) continue;
        const deg = adj.get(sid)?.size ?? 0;
        if (deg === 0) {
          warnings.push({
            severity: 'warning',
            code: 'W_ZERO_OPENINGS_ROOM',
            message: `Space '${obj.name}' has no doors or open passages connecting it to any other space.`,
            entityId: obj.id,
            floorId: obj.floorId,
          });
        } else {
          warnings.push({
            severity: 'warning',
            code: 'W_UNREACHABLE_SPACE',
            message: `Space '${obj.name}' is disconnected from the main accessible component.`,
            entityId: obj.id,
            floorId: obj.floorId,
          });
        }
      }
    }
  }

  // Multi-floor vertical circulation checks
  if (project.floors.length > 1) {
    const connectedFloors = new Set<string>();
    for (const o of project.objects) {
      if ((o.kind === 'stairs' || o.kind === 'elevator') && (o.servedFloorIds?.length ?? 0) >= 2) {
        for (const fid of o.servedFloorIds!) connectedFloors.add(fid);
      }
      if (o.slope && o.floorId) {
        // Ramps that span floor elevations connect those floors
        for (const fl of project.floors) {
          if (fl.elevation >= o.slope.low - 0.15 && fl.elevation <= o.slope.high + 0.15) connectedFloors.add(fl.id);
        }
      }
    }
    for (const fl of project.floors) {
      const hasSpaces = project.objects.some(o => o.floorId === fl.id && isArea(o.kind));
      if (hasSpaces && !connectedFloors.has(fl.id)) {
        warnings.push({
          severity: 'warning',
          code: 'W_DISCONNECTED_FLOOR',
          message: `Floor '${fl.name}' is not served by any multi-floor stair, elevator, or ramp.`,
          floorId: fl.id,
        });
      }
    }
  }

  // Entrance check: if there are spaces on ground/lowest floor, warn if there is no exterior door/gate
  const lowestFloor = [...project.floors].sort((a, b) => a.elevation - b.elevation)[0];
  if (lowestFloor) {
    const outdoorIds = new Set(project.objects.filter(o => o.floorId === null).map(o => o.id));
    const portalsByOpening = new Map<string, (typeof portals)[number][]>();
    for (const p of portals) {
      if (!p.openingId) continue;
      const list = portalsByOpening.get(p.openingId) ?? [];
      list.push(p);
      portalsByOpening.set(p.openingId, list);
    }
    const groundSpaces = project.objects.filter(o => o.floorId === lowestFloor.id && isArea(o.kind));
    const groundDoors = doorsByFloor.get(lowestFloor.id) ?? [];
    const hasExteriorDoor = groundDoors.some(d => {
      if (!openingsWithPortals.has(d.id)) return true;
      return (portalsByOpening.get(d.id) ?? []).some(p => outdoorIds.has(p.a) || outdoorIds.has(p.b));
    });
    if (groundSpaces.length > 0 && !hasExteriorDoor) {
      warnings.push({
        severity: 'warning',
        code: 'W_NO_ENTRANCE',
        message: `Lowest floor '${lowestFloor.name}' has no exterior entrance door or gate.`,
        floorId: lowestFloor.id,
      });
    }
  }

  // Elevator & stair sanity checks
  for (const o of project.objects) {
    if (o.kind === 'elevator' && (o.servedFloorIds?.length ?? 0) < 2) {
      warnings.push({
        severity: 'warning',
        code: 'W_ORPHAN_ELEVATOR',
        message: `Elevator '${o.name}' serves fewer than 2 floors.`,
        entityId: o.id,
        floorId: o.floorId,
      });
    }
    if (o.kind === 'stairs' && o.stairModel === 'straight' && o.floorId) {
      const fl = project.floors.find(f => f.id === o.floorId);
      const run = Math.max(o.width, o.depth);
      if (fl && run > 0 && Math.atan2(fl.height, run) * (180 / Math.PI) > 42) {
        warnings.push({
          severity: 'warning',
          code: 'W_STEEP_STAIR',
          message: `Straight stair '${o.name}' is steep for a ${fl.height.toFixed(1)} m storey (run ${run.toFixed(1)} m); consider 'model switchback' or a longer run.`,
          entityId: o.id,
          floorId: o.floorId,
        });
      }
    }
  }

  // Door swing clearance checks (catch stairs/elevators/fixtures blocking hinged/double doors)
  const barriersById = new Map(project.barriers.map(b => [b.id, b]));
  for (const door of project.objects) {
    if (
      door.kind !== 'door' ||
      door.doorType === 'sliding' ||
      door.doorType === 'revolving' ||
      door.doorType === 'arch' ||
      door.doorType === 'vestibule' ||
      !door.barrierId
    )
      continue;
    const barrier = barriersById.get(door.barrierId);
    if (!barrier) continue;
    const [a, z] = barrierEnds(project, barrier);
    const len = distance(a, z);
    if (len < 1e-4) continue;
    const ux = (z[0] - a[0]) / len;
    const uy = (z[1] - a[1]) / len;
    const swing = door.doorSwing ?? 1;
    const nx = -uy * swing;
    const ny = ux * swing;
    const off = door.offset ?? len / 2;
    const leaf =
      door.doorType === 'storefront'
        ? Math.min(door.width / 2, 1.2)
        : door.doorType === 'double'
          ? door.width / 2
          : door.width;
    const samples: Point[] = [
      [a[0] + ux * off + nx * (leaf * 0.45), a[1] + uy * off + ny * (leaf * 0.45)],
      [a[0] + ux * off + nx * (leaf * 0.8), a[1] + uy * off + ny * (leaf * 0.8)],
    ];
    for (const obs of project.objects) {
      if (obs.id === door.id || obs.floorId !== door.floorId) continue;
      if (obs.kind !== 'stairs' && obs.kind !== 'elevator' && obs.kind !== 'fixture') continue;
      const ring = footprint(obs)[0];
      if (!ring?.length) continue;
      if (samples.some(pt => pointInRing(pt, ring))) {
        warnings.push({
          severity: 'warning',
          code: 'W_DOOR_SWING_BLOCKED',
          message: `Door '${door.name}' swing arc is obstructed by '${obs.name}'.`,
          entityId: door.id,
          floorId: door.floorId,
        });
        break;
      }
    }
  }

  // Fixtures placed outside all drawn spaces on a floor
  for (const fl of project.floors) {
    const spaces = project.objects.filter(o => o.floorId === fl.id && isArea(o.kind));
    if (!spaces.length) continue;
    for (const fix of project.objects) {
      if (fix.floorId !== fl.id || fix.kind !== 'fixture') continue;
      const inside = spaces.some(s => {
        const ring = (s.rings ?? footprint(s))[0];
        return ring ? pointInRing(fix.position, ring) : false;
      });
      if (!inside) {
        warnings.push({
          severity: 'warning',
          code: 'W_FIXTURE_OUTSIDE_ROOM',
          message: `Fixture '${fix.name}' sits outside all rooms on floor '${fl.name}'.`,
          entityId: fix.id,
          floorId: fl.id,
        });
      }
    }
  }

  // Residential habitability profile: habitable rooms should have at least one daylight window
  if (options.profile === 'residential') {
    const HABITABLE = /\b(bed|bedroom|living|lounge|study|studio|office|kitchen|dining)\b/i;
    const windowsByBarrier = new Map<string, SiteObject[]>();
    for (const o of project.objects) {
      if (o.kind === 'window' && o.barrierId) {
        const list = windowsByBarrier.get(o.barrierId) ?? [];
        list.push(o);
        windowsByBarrier.set(o.barrierId, list);
      }
    }
    for (const o of project.objects) {
      if (!isArea(o.kind) || !HABITABLE.test(o.name)) continue;
      if (o.geometry?.mode !== 'boundaries') continue;
      const edgeIds = new Set(o.geometry.loops.flat().map(u => u.edgeId));
      const hasWindow = [...edgeIds].some(eid => (windowsByBarrier.get(eid)?.length ?? 0) > 0);
      if (!hasWindow) {
        warnings.push({
          severity: 'warning',
          code: 'W_HABITABLE_NO_WINDOW',
          message: `Habitable room '${o.name}' has no window on any of its walls.`,
          entityId: o.id,
          floorId: o.floorId,
        });
      }
    }
  }

  return warnings;
}

/** Compact grammar & cheat-sheet for LLM agents and MCP resources. */
export const DSL_REFERENCE = `# Kerros Floorplan DSL Reference

## Coordinate System & Building Orientation
- Local frame: right-handed ENU metres (+x East/right, +y North/up, +z Up).
- Units: m (default), cm, mm, m2, %, deg. Comments: # or //.
- Site orientation: \`origin (lng, lat, bearing)\` or \`bearing <deg>\` rotates the entire building
  CLOCKWISE from True North: local +y (plan "north"/top) points toward compass heading \`bearing\`.
  - \`bearing 0\`   -> +y is True North, south/front facade faces South (default)
  - \`bearing 90\`  -> +y is East, south/front facade faces West
  - \`bearing 180\` -> +y is South, south/front facade faces North
  - \`bearing 270\` -> +y is West, south/front facade faces East
  - Or write \`facing south|east|north|west\` inside \`project { ... }\` to orient the front facade directly.
- Object \`rotation\`: degrees COUNTER-CLOCKWISE in the local plan frame (0 = facing +x/default).
- MapLibre opens rotated to match \`bearing\` so plan-local axes stay square on screen;
  SVG & PDF exports automatically rotate the North arrow to True North.

## Top-level
project "Name" {
  origin (24.938, 60.169)       # optional WGS84 [lng, lat] or [lng, lat, bearing] (omit to use browser GPS)
  bearing 0                     # clockwise site bearing in degrees from True North
  facing south                  # shorthand: north | east | south | west (front facade compass direction)
  basemap plan                  # 'plan' (clean ground, no city buildings) or 'map'
  city-buildings off            # on|off: toggle 3D surrounding map buildings by default
  cadastre off                  # on|off: toggle cadastral parcel lines by default
  labels on                     # on|off (also floor-plan, excavation, coverage)
  lighting day                  # auto | day | evening
  view 3d                       # 2d | 3d | walk
  datum "Site ground level = 0 m"
  description "Optional description"
  initial ground                # opening floor id or 'site'
}
let bay = 4m
grid x [0, 6m, 18m, 30m] y [0, 10m, 26m, 29m]
template office_row(count, bay, y) {
  for i in 1..count {
    room "off_{i}" "Office {i}" at ((i - 1) * bay, y) size bay x 5m
    door between "off_{i}" and corridor width 0.9m swing into "off_{i}"
  }
}
building main "Main Building" exterior limestone   # presets: limestone | brick | darkBrick | plaster | timber
floor ground "Ground Floor" elevation 0m height 3.2m [mezzanine] [code "1"] { ... }
floor upper "Upper Floor" extends ground height 3.0m { ... }  # inherits shell/rooms; child rooms override
roof on main floor upper color "#4a5360" {
  cone at (12, 12) radius 4.5m eave 6.4m peak 11.5m [segments 16]
  section polygon (0,0) (10,0) (10,8) (0,8) ridge (1,4) (9,4) eave 6.4m peak 9.5m
}
site { ... }                    # outdoor ground elements (floorId = null)
for i in 1..4 { ... }           # compile-time loop; interpolate with "{i}"
if i > 1 { ... } else { ... }   # compile-time conditional (==, !=, <, <=, >, >=)

## Inside floor / site (prefer declarative clauses over raw coordinates!)
# 1. Rooms: grid, span, relative, polygon, enclose, or explicit coordinates
room atrium "Atrium" grid (1..2, 0..2) [material terrazzo]
room lobby "Lobby" at (0, 0) size 6m x 4m [material oak] [ceiling 3m]
room kitchen right-of lobby [align start|center|end] [gap 0m] size 4m x 4m separated-by boundary
room hall above [lobby, kitchen] depth 2.5m          # spans combined width of lobby + kitchen!
room nook polygon (0,0) (6,0) (6,4) (3,4) (3,2) (0,2)

# 2. Relationship-first openings (no coordinate math needed!)
door between lobby and hall [at 50%] width 0.95m [type hinged|sliding|double] [swing into lobby]
opening between living and kitchen [at 50%] [width 3m]  # cuts a VirtualBoundary open passage
door entry "Front" on lobby.south at 50% width 1.0m swing in
window w1 on lobby.west at 50% width 1.8m sill 0.9m

# 3. Room-anchored fixtures, vertical circulation & objects
fixture sofa "Sofa" in lobby against south at 50% size 2.4m x 0.9m
fixture wc "WC" in bath against north at 30%
stair s1 "Main Stair" in hall against west at 50% size 2.2m x 3.2m model switchback serves [ground, upper]
elevator lift1 "Lift" in atrium against east at 30% size 2.2m x 2.2m doors [front] serves [ground, upper]
object camera cam1 "Cam 1" in lobby against north at 10% rotation -45 range 12m fov 75
use office_row(4, 4m, 6m)

# 4. Explicit walls (including curved arcs), holes & slopes
wall w1 (0, 0) (10, 0) (10, 6) [close] [thickness 20cm] [height 3.2m]
wall apse (0, 0) (6, 0) arc (6, 6) radius 3m ccw [segments 12] (0, 6) close
boundary (6, 0) (6, 4)          # unwalled VirtualBoundary
hole in atrium at (10, 12) size 3m x 3m
slope on ramp from (0, 0) 0m to (10, 0) -3m

## Spatial ontology & intent assertions (top-level)
zone public "Public Area" spaces [lobby, kitchen] purpose "access"
portal lobby -> secure_room via entry attests confirmed
expect living.area >= 22m2      # also .width, .depth, total.area, or floor.room.area
expect connected lobby and hall # verifies walkable connectivity (incl. stairs/lifts)
expect all-reachable            # fails if any space is isolated
expect lint-clean [profile residential]
`;
