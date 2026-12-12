import type { FilterSpecification, Map as GLMap } from 'maplibre-gl';
import polygonClipping from 'polygon-clipping';
import { closeRing, openRing, pointInRing, ringArea, toLngLat, toLocal } from '../model/geometry';
import type { BasemapVectorSchema } from '../model/host';
import type { Origin, Point } from '../model/types';

type FootprintsSchema = NonNullable<BasemapVectorSchema['footprints']>;

export interface AdoptedFootprint {
  rings: Point[][];
  lngLatRings: [number, number][][];
  sourceId: string | number;
  storeys: number;
  name: string;
  clickLngLat?: [number, number];
}

/** Resolve the clicked basemap building footprint across all loaded tiles (unclipped source features),
 *  union tile pieces, filter invalid holes, and return both local and WGS84 rings. */
export function resolveAdoptedFootprint(
  m: GLMap,
  fp: FootprintsSchema,
  point: { x: number; y: number },
  origin: Origin,
  threeD: boolean,
): { ok: true; adopted: AdoptedFootprint } | { ok: false; reason: 'miss' | 'fail' } {
  const layers = m
    .getStyle()
    .layers.filter(l => 'source-layer' in l && l['source-layer'] === fp.sourceLayer && l.id !== 'kerros-city-3d')
    .map(l => l.id);
  const queryLayers = threeD && m.getLayer('kerros-city-3d') ? ['kerros-city-3d', ...layers] : layers;
  const hit = queryLayers.length
    ? m
        .queryRenderedFeatures(
          [
            [point.x - 4, point.y - 4],
            [point.x + 4, point.y + 4],
          ],
          { layers: queryLayers },
        )
        .find(f => f.properties?.[fp.idField] !== undefined)
    : undefined;
  if (!hit) return { ok: false, reason: 'miss' };

  const id = hit.properties[fp.idField] as string | number;
  const filter = ['==', ['get', fp.idField], id] as unknown as FilterSpecification;
  const hitSource = hit.source || (hit.layer as unknown as { source?: string })?.source;
  const rawSourceFeatures = hitSource ? m.querySourceFeatures(hitSource, { sourceLayer: fp.sourceLayer, filter }) : [];
  const sourceFeatures = rawSourceFeatures.filter(f => f.properties?.[fp.idField] === id);
  const features = sourceFeatures.length
    ? sourceFeatures
    : m
        .queryRenderedFeatures(undefined, { layers: layers.length ? layers : queryLayers, filter })
        .filter(f => f.properties?.[fp.idField] === id);

  const polys: Point[][][] = [];
  for (const f of features) {
    const g = f.geometry;
    if (g.type === 'Polygon') polys.push(g.coordinates.map(r => r.map(pt => toLocal(pt as Point, origin))));
    else if (g.type === 'MultiPolygon')
      for (const poly of g.coordinates) polys.push(poly.map(r => r.map(pt => toLocal(pt as Point, origin))));
  }

  try {
    const union = polygonClipping.union(...(polys.map(poly => [poly]) as [Point[][][]]));
    const best = ([...union] as Point[][][]).sort((a, b) => ringArea(b[0] as Point[]) - ringArea(a[0] as Point[]))[0];
    if (!best?.length) return { ok: false, reason: 'fail' };
    const tidy = (ring: Point[]) => {
      const out: Point[] = [];
      for (const pt of openRing(ring))
        if (!out.length || Math.hypot(pt[0] - out[out.length - 1][0], pt[1] - out[out.length - 1][1]) > 0.2)
          out.push(pt);
      while (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.2)
        out.pop();
      return out;
    };
    const rawRings = best.map(tidy).filter(r => r.length >= 3);
    if (!rawRings.length) return { ok: false, reason: 'fail' };
    const outerClosed = closeRing(rawRings[0]);
    const outerArea = ringArea(rawRings[0]);
    const rings = [
      rawRings[0],
      ...rawRings
        .slice(1)
        .filter(h => ringArea(h) > 4 && ringArea(h) < outerArea * 0.85 && h.every(pt => pointInRing(pt, outerClosed))),
    ];
    const lngLatRings = rings.map(r => r.map(pt => toLngLat(pt, origin) as [number, number]));
    const ll = m.unproject([point.x, point.y]);
    return {
      ok: true,
      adopted: {
        rings,
        lngLatRings,
        sourceId: id,
        storeys: fp.storeys?.(hit.properties) ?? 1,
        name: fp.name?.(hit.properties) ?? 'City building',
        clickLngLat: [ll.lng, ll.lat],
      },
    };
  } catch {
    return { ok: false, reason: 'fail' };
  }
}
