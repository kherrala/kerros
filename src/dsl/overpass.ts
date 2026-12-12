import polygonClipping from 'polygon-clipping';
import { centroid, pointInRing, ringArea, toLocal } from '../model/geometry';
import type { Origin, Point } from '../model/types';
import {
  generateDslFromOsm,
  type GenerateOsmDslResult,
  type OsmBuildingContext,
  type OsmNode,
  type OsmPolygon,
  type OsmWall,
} from './osmToDsl';

export interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  nodes?: number[];
  members?: { type: string; ref: number; role: string }[];
  tags?: Record<string, string>;
}

const DEFAULT_OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const OSM_MAP_API = 'https://api.openstreetmap.org/api/0.6/map.json';

/** Stitch connected OSM way segments (e.g. multipolygon outer/inner relation members) into closed rings. */
function stitchWays(segments: [number, number][][]): [number, number][][] {
  const pool = segments.map(s => s.slice()).filter(s => s.length >= 2);
  const rings: [number, number][][] = [];
  const samePt = (a: [number, number], b: [number, number]) =>
    Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;

  while (pool.length) {
    const cur = pool.shift()!;
    let changed = true;
    while (changed && !samePt(cur[0], cur[cur.length - 1])) {
      changed = false;
      const tail = cur[cur.length - 1];
      for (let i = 0; i < pool.length; i++) {
        const seg = pool[i];
        if (samePt(tail, seg[0])) {
          cur.push(...seg.slice(1));
          pool.splice(i, 1);
          changed = true;
          break;
        }
        if (samePt(tail, seg[seg.length - 1])) {
          cur.push(...seg.slice(0, -1).reverse());
          pool.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (cur.length >= 4) rings.push(cur);
  }
  return rings;
}

function closeLngLat(ring: [number, number][]): Point[] {
  if (!ring.length) return [];
  const a = ring[0];
  const b = ring[ring.length - 1];
  return a[0] === b[0] && a[1] === b[1] ? ring : [...ring, a];
}

function approxMeters(a: [number, number], b: [number, number]): number {
  const latMid = ((a[1] + b[1]) / 2) * (Math.PI / 180);
  const dx = (b[0] - a[0]) * 111320 * Math.cos(latMid);
  const dy = (b[1] - a[1]) * 111320;
  return Math.hypot(dx, dy);
}

function ringsAreaSum(multi: number[][][][]): number {
  let total = 0;
  for (const poly of multi) {
    if (!poly.length) continue;
    total += Math.abs(ringArea(poly[0] as Point[]));
    for (let i = 1; i < poly.length; i++) total -= Math.abs(ringArea(poly[i] as Point[]));
  }
  return Math.max(0, total);
}

/** Parse raw Overpass JSON elements into a filtered `OsmBuildingContext` for the clicked footprint. */
export function parseOverpassElements(
  elements: OverpassElement[],
  clickedRing: [number, number][],
  clickLngLat?: [number, number],
): OsmBuildingContext {
  const nodes = new Map<number, [number, number]>();
  const ways = new Map<number, [number, number][]>();

  for (const el of elements) {
    if (el.type === 'node' && el.lon !== undefined && el.lat !== undefined) {
      nodes.set(el.id, [el.lon, el.lat]);
    }
  }
  for (const el of elements) {
    if (el.type === 'way' && el.nodes?.length) {
      const pts = el.nodes.map(id => nodes.get(id)).filter((p): p is [number, number] => !!p);
      if (pts.length >= 2) ways.set(el.id, pts);
    }
  }

  const clickedCenter = centroid(clickedRing) as [number, number];
  const localOrigin: Origin = [clickedCenter[0], clickedCenter[1]];
  const toLocalRing = (ring: [number, number][]): Point[] => closeLngLat(ring).map(pt => toLocal(pt, localOrigin));
  const clickedLocal = toLocalRing(clickedRing);
  const clickedAreaM2 = Math.max(1, Math.abs(ringArea(clickedLocal)));
  const polygons: (OsmPolygon & { isRelation?: boolean })[] = [];

  for (const el of elements) {
    const tags = el.tags;
    if (!tags) continue;
    if (el.type === 'way') {
      const ring = ways.get(el.id);
      if (ring && ring.length >= 4) polygons.push({ id: el.id, tags, ring });
    } else if (el.type === 'relation' && el.members?.length) {
      const outerSegs = el.members
        .filter(m => m.type === 'way' && (m.role === 'outer' || m.role === ''))
        .map(m => ways.get(m.ref))
        .filter((r): r is [number, number][] => !!r && r.length >= 2);
      const innerSegs = el.members
        .filter(m => m.type === 'way' && m.role === 'inner')
        .map(m => ways.get(m.ref))
        .filter((r): r is [number, number][] => !!r && r.length >= 2);
      const outers = stitchWays(outerSegs);
      const inners = stitchWays(innerSegs);
      if (outers.length) {
        outers.sort((a, b) => Math.abs(ringArea(closeLngLat(b))) - Math.abs(ringArea(closeLngLat(a))));
        polygons.push({
          id: el.id,
          tags,
          ring: outers[0],
          holes: inners.length ? inners : undefined,
          isRelation: true,
        });
      }
    }
  }

  // Pick the best matching OSM `building` polygon using exact polygon Intersection-over-Union (IoU)
  // in local metres. Immune to touching neighbor party walls, vertex density, and U-shaped courtyards.
  let building: OsmPolygon | undefined;
  let bestScore = -1;
  let matchIoU = 0;
  for (const poly of polygons) {
    if (!poly.tags.building || poly.tags['building:part']) continue;
    const c = centroid(poly.ring) as [number, number];
    const polyLocal = toLocalRing(poly.ring);
    const polyAreaM2 = Math.max(1, Math.abs(ringArea(polyLocal)));
    const d = approxMeters(c, clickedCenter);
    const maxReach = Math.sqrt(Math.max(clickedAreaM2, polyAreaM2)) * 2.5 + 35;
    if (d > maxReach) continue;

    let interAreaM2 = 0;
    try {
      const polyClip = poly.holes?.length ? [polyLocal, ...poly.holes.map(h => toLocalRing(h))] : [polyLocal];
      const inter = polygonClipping.intersection(
        [clickedLocal] as never,
        polyClip as never,
      ) as unknown as number[][][][];
      interAreaM2 = ringsAreaSum(inter);
    } catch {
      // Fallback if OSM ring has degenerate self-crossing
      if (pointInRing(clickedCenter, closeLngLat(poly.ring)) || pointInRing(c, closeLngLat(clickedRing))) {
        interAreaM2 = Math.min(clickedAreaM2, polyAreaM2) * 0.5;
      }
    }
    const overlapMin = interAreaM2 / Math.min(clickedAreaM2, polyAreaM2);
    const overlapPoly = interAreaM2 / polyAreaM2;
    const clickInside = clickLngLat ? pointInRing(clickLngLat, closeLngLat(poly.ring)) : false;
    if (overlapMin < 0.25 && !clickInside) continue;
    const unionAreaM2 = Math.max(1, clickedAreaM2 + polyAreaM2 - interAreaM2);
    const iou = interAreaM2 / unionAreaM2;
    const roofFactor = poly.tags.building === 'roof' ? 0.22 : 1;
    const relBonus = poly.isRelation ? 0.04 : 0;
    // When the basemap merges a whole city block into one polygon, prefer the exact individual OSM
    // building containing the user's click point and nested inside the block (`overlapPoly >= 0.78`).
    const blockSubMatch = clickInside && overlapPoly >= 0.78 && polyAreaM2 < clickedAreaM2 * 0.85;
    const effectiveIoU = blockSubMatch ? Math.max(iou, 0.82) : iou;
    const score = effectiveIoU * roofFactor + relBonus + (clickInside ? 0.12 : 0);
    if (score > bestScore) {
      bestScore = score;
      building = poly;
      matchIoU = effectiveIoU;
    }
  }

  const refRing = building && matchIoU >= 0.45 ? building.ring : clickedRing;
  const refClosed = closeLngLat(refRing);
  const refLocal = toLocalRing(refRing);
  const refCenter = centroid(refRing) as [number, number];
  const refRadius = Math.max(...refRing.map(pt => approxMeters(pt, refCenter))) + 6;

  const isNearBuilding = (pt: [number, number]) =>
    pointInRing(pt, refClosed) || approxMeters(pt, refCenter) <= refRadius;

  const parts: OsmPolygon[] = [];
  const indoorRooms: OsmPolygon[] = [];
  for (const poly of polygons) {
    if (poly === building) continue;
    const c = centroid(poly.ring) as [number, number];
    let inside = pointInRing(c, refClosed);
    if (!inside && poly.tags['building:part']) {
      try {
        const pLocal = toLocalRing(poly.ring);
        const pArea = Math.max(1, Math.abs(ringArea(pLocal)));
        const inter = polygonClipping.intersection([refLocal] as never, [pLocal] as never) as unknown as number[][][][];
        inside = ringsAreaSum(inter) / pArea >= 0.45;
      } catch {
        inside = false;
      }
    }
    if (!inside) continue;
    if (poly.tags['building:part']) parts.push(poly);
    else if (poly.tags.indoor === 'room' || poly.tags.indoor === 'corridor' || poly.tags.indoor === 'area') {
      indoorRooms.push(poly);
    }
  }

  // Extract linear OSM Simple Indoor Tagging partition walls (`indoor=wall`)
  const indoorWalls: OsmWall[] = [];
  for (const el of elements) {
    if (el.type !== 'way' || el.tags?.indoor !== 'wall') continue;
    const pts = ways.get(el.id);
    if (!pts || pts.length < 2) continue;
    if (pts.some(p => pointInRing(p, refClosed))) {
      indoorWalls.push({ id: el.id, tags: el.tags, path: pts });
    }
  }

  const entrances: OsmNode[] = [];
  const indoorNodes: OsmNode[] = [];
  for (const el of elements) {
    if (el.type !== 'node' || !el.tags || el.lon === undefined || el.lat === undefined) continue;
    const pos: [number, number] = [el.lon, el.lat];
    if (!isNearBuilding(pos)) continue;
    if (el.tags.entrance) {
      entrances.push({ id: el.id, tags: el.tags, position: pos });
    } else if (
      pointInRing(pos, refClosed) &&
      (el.tags.shop || el.tags.amenity || el.tags.office || el.tags.tourism || el.tags.indoor)
    ) {
      indoorNodes.push({ id: el.id, tags: el.tags, position: pos });
    }
  }

  return {
    building,
    matchIoU: building ? matchIoU : undefined,
    parts,
    entrances,
    indoorRooms,
    indoorWalls,
    indoorNodes,
  };
}

/**
 * Fetch OpenStreetMap S3DB (`building`, `building:part`, `roof:*`, `entrance=*`) and
 * Simple Indoor Tagging (`indoor=*`, `level=*`) features for a single clicked building footprint.
 * Returns `null` gracefully if offline, timed out, or rate-limited.
 */
export async function fetchOsmBuildingContext(
  footprintLngLat: [number, number][],
  opts?: { timeoutMs?: number; endpoints?: string[]; clickLngLat?: [number, number] },
): Promise<OsmBuildingContext | null> {
  if (footprintLngLat.length < 3 || typeof fetch === 'undefined') return null;
  let minLon = Infinity,
    maxLon = -Infinity,
    minLat = Infinity,
    maxLat = -Infinity;
  for (const [lon, lat] of footprintLngLat) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  const padLat = 0.00008; // ~9 m
  const padLon = 0.00018; // ~9 m at Nordic latitudes
  const s = (minLat - padLat).toFixed(6);
  const w = (minLon - padLon).toFixed(6);
  const n = (maxLat + padLat).toFixed(6);
  const e = (maxLon + padLon).toFixed(6);

  const timeoutMs = opts?.timeoutMs ?? 6500;

  // 1. Primary: Official OpenStreetMap 0.6 `/map.json` endpoint — sub-second for single-building
  //    bounding boxes, CORS-enabled, and returns the exact same `{ elements }` JSON schema.
  if (!opts?.endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(`${OSM_MAP_API}?bbox=${w},${s},${e},${n}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (res.ok) {
        const data = (await res.json()) as { elements?: OverpassElement[] };
        if (Array.isArray(data.elements) && data.elements.length > 0) {
          return parseOverpassElements(data.elements, footprintLngLat, opts?.clickLngLat);
        }
      }
    } catch {
      // Fall through to Overpass mirrors
    } finally {
      clearTimeout(timer);
    }
  }

  // 2. Secondary fallback: public Overpass API mirrors
  const bbox = `${s},${w},${n},${e}`;
  const query = `[out:json][timeout:8];
(
  way["building"](${bbox});
  relation["building"](${bbox});
  way["building:part"](${bbox});
  relation["building:part"](${bbox});
  node["entrance"](${bbox});
  way["indoor"](${bbox});
  node["indoor"](${bbox});
  node["shop"](${bbox});
  node["amenity"](${bbox});
);
out body;
>;
out skel qt;`;

  const endpoints = opts?.endpoints ?? DEFAULT_OVERPASS_ENDPOINTS;

  for (const endpoint of endpoints) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      if (!res.ok) continue;
      const data = (await res.json()) as { elements?: OverpassElement[] };
      if (!Array.isArray(data.elements)) continue;
      return parseOverpassElements(data.elements, footprintLngLat, opts?.clickLngLat);
    } catch {
      // Try next Overpass mirror or degrade gracefully to basemap-only DSL generation
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

/** Lazy-loaded helper for Code Mode / Adopt: fetch OSM context and compile Kerros DSL for a clicked map lot. */
export async function adoptMapBuildingToDsl(adopted: {
  lngLatRings: [number, number][][];
  sourceId: string | number;
  storeys: number;
  name: string;
  clickLngLat?: [number, number];
  projectId?: string;
  appendTo?: { existingDsl: string; origin: Origin; existingBuildingKeys?: string[] };
}): Promise<(GenerateOsmDslResult & { message: string; idealZoom: number }) | null> {
  const outer = adopted.lngLatRings[0];
  if (!outer || outer.length < 3) return null;
  const osm = await fetchOsmBuildingContext(outer, { clickLngLat: adopted.clickLngLat });
  const existingDsl = adopted.appendTo?.existingDsl?.trim();
  const pt0 = outer[0];
  const distM = adopted.appendTo
    ? Math.hypot(
        (pt0[0] - adopted.appendTo.origin[0]) * 111320 * Math.cos((pt0[1] * Math.PI) / 180),
        (pt0[1] - adopted.appendTo.origin[1]) * 111320,
      )
    : 0;
  const safeAppendTo =
    adopted.appendTo && existingDsl && distM < 2500
      ? {
          ...adopted.appendTo,
          existingDsl: existingDsl.replace(/^\s*expect\b[^\n]*$/gm, '').trimEnd(),
        }
      : undefined;
  let res = generateDslFromOsm({
    footprintLngLat: outer,
    holesLngLat: adopted.lngLatRings.slice(1),
    fallback: { name: adopted.name, storeys: adopted.storeys, sourceId: adopted.sourceId },
    osm,
    projectId: adopted.projectId,
    appendTo: safeAppendTo,
  });
  // Resilient fallback: if complex OSM holes/indoor rooms caused a compile rejection, retry cleanly from outer footprint
  if (!res.compiled.ok) {
    res = generateDslFromOsm({
      footprintLngLat: outer,
      fallback: { name: res.buildingName || adopted.name, storeys: adopted.storeys, sourceId: adopted.sourceId },
      osm: osm?.building
        ? {
            building: { ...osm.building, holes: undefined },
            parts: [],
            entrances: osm.entrances,
            indoorRooms: [],
            indoorNodes: [],
          }
        : null,
      projectId: adopted.projectId,
      appendTo: safeAppendTo,
    });
  }
  // Last-resort basemap-only retry if OSM geometry itself was degenerate
  if (!res.compiled.ok) {
    res = generateDslFromOsm({
      footprintLngLat: outer,
      fallback: { name: res.buildingName || adopted.name, storeys: adopted.storeys, sourceId: adopted.sourceId },
      osm: null,
      projectId: adopted.projectId,
      appendTo: safeAppendTo,
    });
  }
  const lons = outer.map(p => p[0]);
  const lats = outer.map(p => p[1]);
  const spanM = Math.max(
    (Math.max(...lons) - Math.min(...lons)) * 111320 * Math.cos(((lats[0] ?? 60) * Math.PI) / 180),
    (Math.max(...lats) - Math.min(...lats)) * 111320,
  );
  const idealZoom = spanM > 110 ? 15.8 : spanM > 60 ? 16.5 : 17.3;
  return {
    ...res,
    idealZoom,
    message: res.appended
      ? `Added “${res.buildingName}” to DSL (${res.summary.storeys} storeys, ${res.summary.roofShape} roof).`
      : `Generated DSL for “${res.buildingName}” (${res.summary.storeys} storeys, ${res.summary.roofShape} roof).`,
  };
}
