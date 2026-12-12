import { compileDsl } from '../../src/dsl';
import { stockmannNavigation } from './stockmannNavigation';
import { stockmannFitout, stockmannMezzanine } from './stockmannFitout';
import { STOCKMANN_ID } from './ids';
import { STOCKMANN_DSL } from './stockmannDsl';
import { attachOntology } from './ontology';
import { stockmannGuardrails } from './stockmannGuardrails';
import { stockmannGarage } from './stockmannGarage';
import type { ObjectKind, Point, ProjectDocument, Ring, SiteObject } from '@kerros/schema';
import {
  addNavEdge,
  addNavNode,
  centroid,
  chainVertical,
  closeRing,
  createObject,
  distance,
  isArea,
  isVertical,
  navPath,
  normalizeBoundaries,
  objectPosition,
  pointInRing,
  primaryShafts,
  rectangle,
  segmentProjection,
  barrierEnds,
} from '@kerros/schema';

// The reference app's default new project lives in blank.ts, so the picker can offer an empty site
// without loading the campus that happens to share this file. Re-exported here for the tests and
// scripts that have always reached for it at this name.
import { newProject } from './blank';
export { newProject };
export { createObject } from '@kerros/schema';

function poly(
  p: ProjectDocument,
  kind: ObjectKind,
  name: string,
  points: Point[],
  floorId: string | null,
  color?: string,
) {
  const object = createObject(kind, centroid(points), floorId, name);
  const xs = points.map(pt => pt[0]),
    ys = points.map(pt => pt[1]);
  object.width = Math.max(...xs) - Math.min(...xs);
  object.depth = Math.max(...ys) - Math.min(...ys);
  object.rings = [closeRing(points.map(pt => [...pt] as Point))];
  object.color = color;
  p.objects.push(object);
  return object;
}

/** Push a ring outward from its centre by `metres`. */
function outset(ring: Point[], metres: number): Point[] {
  const c = centroid(ring);
  return ring.map(pt => {
    const dx = pt[0] - c[0],
      dy = pt[1] - c[1],
      len = Math.hypot(dx, dy) || 1;
    return [pt[0] + (dx / len) * metres, pt[1] + (dy / len) * metres] as Point;
  });
}

// Surveyed MML/OSM Stockmann footprint (mtk_id 417563654), split at [44.6, 6.3] along Mannerheimintie
// where the preserved 1897 Argos Building meets Sigurd Frosterus's 1930 clinker brick block.
const STK: Point[] = [
  [21.3, -56.7],
  [-15.8, -42.8],
  [-23.8, -34.8],
  [-51.6, 2.5],
  [3.6, 41.9],
  [42.5, 60.5],
  [57.2, 40.2],
  [44.6, 6.3],
];
const ATRIUM: Point[] = [
  [-9, -9],
  [17, -9],
  [17, 17],
  [-9, 17],
];
const ENT: Point[] = [
  [-16, -16],
  [24, -16],
  [24, 24],
  [-16, 24],
];

const PLATE_COLORS: Record<string, string> = {
  'floor-basement': '#d2d8de',
  'floor-b1a': '#e0e6ec',
  'floor-b1': '#d2d8de',
  'floor-ground': '#e1e6ea',
  'floor-entresol': '#edf1f5',
  'floor-01': '#e1e6ea',
  'floor-02': '#e1e6ea',
  'floor-03': '#e1e6ea',
  'floor-04': '#e1e6ea',
  'floor-05': '#e1e6ea',
  'floor-06': '#e1e6ea',
  'floor-07': '#dfe6ec',
  'floor-08': '#dfe6ec',
  'floor-09': '#dfe6ec',
};

/** Whether a point sits on solid floor on `floorId` — inside an area outline and clear of its voids. */
const standsOn = (p: ProjectDocument, floorId: string, pt: Point) =>
  p.objects.some(
    o =>
      o.floorId === floorId &&
      isArea(o.kind) &&
      o.rings?.length &&
      pointInRing(pt, o.rings[0]) &&
      !o.rings.slice(1).some(h => pointInRing(pt, h)),
  );

/** The places a vertical shaft needs a floor under it: both comb plates of an escalator, centre otherwise. */
function landings(o: SiteObject): Point[] {
  if (o.stairModel !== 'escalator') return [o.position];
  const rad = (o.rotation * Math.PI) / 180;
  const [ux, uy] = [Math.sin(rad), -Math.cos(rad)];
  const reach = o.depth / 2 - Math.min(1, o.depth / 4) / 2;
  return [1, -1].map(s => [o.position[0] + ux * reach * s, o.position[1] + uy * reach * s] as Point);
}

/** Footprint around every vertical shaft on a storey so interior fit-out partitions stay clear of wells. */
const shaftClearances = (p: ProjectDocument, floorId: string): Ring[] =>
  p.objects
    .filter(o => isVertical(o.kind) && o.servedFloorIds?.includes(floorId))
    .map(o => rectangle(o.position, o.width + 2, o.depth + 2, o.rotation));

export function createDemo(): ProjectDocument {
  const p = createCampus();
  // Describe the building as well as draw it: vertical cores become zones, doors become portals, so
  // the structure panel and the router have something real to work with.
  attachOntology(p);
  return p;
}

/**
 * Compile Stockmann Helsinki directly from `STOCKMANN_DSL` (14 storeys, granite/brick/sandstone
 * exterior facades, unbroken window bay arrays, street entrances, structural cores, travertine
 * Valopiha colonnade, opposing escalators, spiral stairs, lift shafts, complete multi-material
 * roofscape, cantilevered bronze corner awning + Stockmann Clock, boulevard lanterns & POIs),
 * then layer the department-store fit-out, 3-level underground garage, bronze Valopiha guardrails,
 * and walkable navigation graph on top of the compiled model.
 */
function createCampus(): ProjectDocument {
  const compiled = compileDsl(STOCKMANN_DSL, {
    projectId: STOCKMANN_ID,
    buildingId: k => k.replace(/_/g, '-'),
    floorId: k => k.replace(/_/g, '-'),
  });
  if (!compiled.ok) {
    throw new Error(
      `Stockmann DSL failed to compile:\n${compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')}`,
    );
  }
  const p = structuredClone(compiled.project);
  p.referenceNote =
    'Compiled from declarative Stockmann Helsinki DSL (Frosterus 1930 + Argos 1897 exterior, cores, shafts, roofscape & corner clock awning) with open-plan department fit-out, underground garage and navigation.';
  p.dsl = { source: STOCKMANN_DSL, authoring: 'hybrid' };

  // Canonical barrier labels & live escalator feeds on the DSL-compiled shell.
  for (const b of p.barriers) {
    if (b.kind !== 'wall') continue;
    if (/core/i.test(b.name)) {
      b.name = 'Partition';
    } else if (/aleksi|keskus|mansku|argos/i.test(b.name)) {
      b.name = 'Facade wall';
    }
  }
  for (const o of p.objects) {
    if (o.stairModel === 'escalator' || (o.kind === 'door' && /entrance/i.test(o.name))) {
      o.feedId = `feed-${o.id}`;
    }
  }

  // Convert each DSL floor's base slab room into a structural `zone` floor plate so `stockmannFitout`
  // and `stockmannMezzanine` subdivide the level cleanly into departments, corridors & salons.
  for (const o of p.objects) {
    if (o.kind !== 'room' || !o.floorId) continue;
    if (/:plate$|_gallery$/i.test(o.id)) {
      o.kind = 'zone';
      o.geometry = undefined;
      o.color = PLATE_COLORS[o.floorId] ?? '#e1e6ea';
    }
  }

  // Subterranean connections & service dock on the basement levels.
  const tunnel = (s: Point, len: number, w: number): Point[] => {
    const d: Point = [-0.571, 0.821],
      q: Point = [0.821, 0.571];
    return [
      [s[0] + q[0] * w, s[1] + q[1] * w],
      [s[0] + d[0] * len + q[0] * w, s[1] + d[1] * len + q[1] * w],
      [s[0] + d[0] * len - q[0] * w, s[1] + d[1] * len - q[1] * w],
      [s[0] - q[0] * w, s[1] - q[1] * w],
    ];
  };
  poly(p, 'zone', 'Tunnel to Academic Bookstore', tunnel([8, 16], 48, 2.6), 'floor-b1a', '#56585e');
  poly(p, 'zone', 'Service tunnel · Keskuskatu', tunnel([-6, 26], 58, 4), 'floor-b1', '#54565c');
  poly(
    p,
    'room',
    'Loading dock',
    [
      [-14, 16],
      [2, 16],
      [2, 26],
      [-14, 26],
    ],
    'floor-b1',
    '#d5dae0',
  );
  const ramp = createObject(
    'poi',
    [-6 - 0.571 * 54, 26 + 0.821 * 54] as Point,
    'floor-b1',
    'Service ramp from Kaivokatu',
  );
  ramp.symbol = 'service';
  p.objects.push(ramp);

  // Site paving parcel out to the street kerbs + building footprint polygon.
  const parcel = poly(p, 'parcel', 'Property boundary', outset(STK, 7), null, '#b9b6ae');
  parcel.material = 'paving';
  poly(p, 'building', 'Stockmann', STK, null, '#dadee4');

  // Trim every vertical shaft's servedFloorIds to levels where all its landings stand on solid floor.
  for (const o of p.objects) {
    if (!isVertical(o.kind) || !o.servedFloorIds) continue;
    const feet = landings(o);
    o.servedFloorIds = o.servedFloorIds.filter(id => feet.every(pt => standsOn(p, id, pt)));
  }

  // Interior department-store fit-out across all 12 main levels + 2 atrium mezzanines.
  stockmannMezzanine(p, 'floor-entresol', closeRing(ENT), closeRing(ATRIUM));
  stockmannMezzanine(p, 'floor-b1a', closeRing(ENT), closeRing(ATRIUM));
  for (const fl of p.floors) {
    if (fl.mezzanine) continue;
    // Temporarily lift DSL-compiled exterior windows while interior partitions split T-junctions,
    // then re-bind each DSL window onto its normalized exterior facade sub-segment.
    const dslWindows = p.objects.filter(o => o.floorId === fl.id && o.kind === 'window');
    if (dslWindows.length) p.objects = p.objects.filter(o => !(o.floorId === fl.id && o.kind === 'window'));
    const voids = fl.elevation > 0 ? [ATRIUM] : [];
    stockmannFitout(p, fl.id, closeRing(STK), voids.map(closeRing), shaftClearances(p, fl.id));
    normalizeBoundaries(p, fl.id);
    if (dslWindows.length) {
      const facadeWalls = p.barriers.filter(b => b.floorId === fl.id && b.kind === 'wall' && b.name === 'Facade wall');
      for (const win of dslWindows) {
        let best: { b: (typeof facadeWalls)[number]; off: number; len: number; dist: number; pt: Point } | null = null;
        for (const b of facadeWalls) {
          const [ba, bb] = barrierEnds(p, b);
          const proj = segmentProjection(win.position, ba, bb);
          if (proj.distance > 0.15 || proj.t < 0 || proj.t > 1) continue;
          if (!best || proj.distance < best.dist)
            best = { b, off: proj.t * proj.length, len: proj.length, dist: proj.distance, pt: proj.point };
        }
        if (!best) continue;
        const margin = win.width / 2 + 0.12;
        if (best.len < margin * 2) continue;
        const off = Math.max(margin, Math.min(best.len - margin, best.off));
        if (
          p.objects.some(
            o => o.barrierId === best!.b.id && Math.abs((o.offset ?? 0) - off) < (o.width + win.width) / 2 + 0.18,
          )
        )
          continue;
        const [ba, bb] = barrierEnds(p, best.b);
        const t = off / best.len;
        win.barrierId = best.b.id;
        win.offset = off;
        win.position = [ba[0] + (bb[0] - ba[0]) * t, ba[1] + (bb[1] - ba[1]) * t];
        p.objects.push(win);
      }
    }
  }

  // Authentic material finishes: shopping-hall terrazzo on retail/basement levels, warm oak on the
  // Café Entresol gallery, and curated terrazzo/oak/wool-carpet zones on the upper restaurant & studio floors.
  for (const o of p.objects) {
    if (o.floorId === null || !['room', 'zone'].includes(o.kind)) continue;
    if (['floor-07', 'floor-08', 'floor-09'].includes(o.floorId)) {
      if (o.kind === 'zone') {
        o.material = 'terrazzo';
        o.color = '#e3ded4';
      } else if (
        o.category === 'circulation' ||
        /corridor|lobby|promenade|passage|approach|concourse|aisle/i.test(o.name)
      ) {
        o.material = 'terrazzo';
        o.color = '#e5e0d7';
      } else if (
        /lounge|meeting|training|interview|board|commons|breakout|executive|dining|café|bistro|bar/i.test(o.name)
      ) {
        o.material = 'oak';
        o.color = '#c9ad85';
      } else {
        o.material = 'carpet';
        o.color = '#c9cdd0';
      }
    } else {
      o.material = o.floorId === 'floor-entresol' ? 'oak' : 'terrazzo';
      o.color = o.floorId === 'floor-entresol' ? '#cdb28b' : '#e6dfcf';
    }
  }

  // Three underground parking decks (P1-P3), Valopiha bronze-and-glass balustrades, and full navigation.
  stockmannGarage(p);
  stockmannGuardrails(p, ENT, ATRIUM);
  campusNav(p);
  stockmannNavigation(p);
  return p;
}

// Vertical rides and exterior connections are explicit; indoor walking comes from the fit-out.
function campusNav(p: ProjectDocument) {
  const primary = primaryShafts(p);
  for (const o of p.objects) if (isVertical(o.kind) && primary.has(o.id)) chainVertical(p, o);
  const outs: Point[] = [];
  for (const [dname, outPt] of [
    ['Stockmann Clock entrance', [-22.5, -41.5]],
    ['Aleksanterinkatu entrance', [7, -55]],
    ['Mannerheimintie entrance', [39, -17.5]],
    ['Keskuskatu entrance', [-37, -24]],
  ] as [string, Point][]) {
    const door = p.objects.find(o => o.kind === 'door' && o.name === dname && o.floorId === 'floor-ground');
    if (!door) continue;
    const insidePt = objectPosition(p, door),
      inside = addNavNode(p, 'floor-ground', insidePt, door.id),
      outside = addNavNode(p, null, outPt);
    addNavEdge(p, 'door', inside, outside, door.id);
    outs.push(outPt);
  }
  const main = p.objects.find(o => o.name === 'Main entrance');
  if (main) {
    addNavNode(p, null, main.position, main.id);
    navPath(p, null, [...outs, main.position]);
  }
  for (const gate of p.objects)
    if (gate.floorId === null && gate.kind === 'gate' && gate.symbol === 'driveway' && outs.length) {
      const near = outs.reduce((best, pt) => (distance(pt, gate.position) < distance(best, gate.position) ? pt : best));
      const half: Point = [(near[0] + gate.position[0]) / 2, (near[1] + gate.position[1]) / 2];
      navPath(p, null, [near, half, gate.position]);
    }
}
