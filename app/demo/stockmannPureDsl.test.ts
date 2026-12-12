import { describe, expect, it } from 'vitest';
import {
  compileDsl,
  describeProject,
  exportArchitecturalPdf,
  exportArchitecturalSvg,
  lintProject,
  validateProject,
} from '../../src/schema';
import { STOCKMANN_DSL_ID } from './ids';
import { createStockmannDsl, STOCKMANN_PURE_DSL } from './stockmannPureDsl';

describe('Stockmann Helsinki · Pure Code-First DSL sample', () => {
  it('compiles cleanly with zero errors, all-reachable spaces, multi-material roofscape, and valid exports', () => {
    const compiled = compileDsl(STOCKMANN_PURE_DSL, { projectId: STOCKMANN_DSL_ID });
    expect(compiled.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;

    const project = compiled.project;
    expect(project.id).toBe(STOCKMANN_DSL_ID);
    expect(project.dsl?.authoring).toBe('code');
    expect(() => validateProject(JSON.parse(JSON.stringify(project)))).not.toThrow();

    const desc = describeProject(project);
    expect(desc.floorCount).toBe(11);
    expect(desc.totalAreaM2).toBeGreaterThanOrEqual(48000);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);
    expect(lintProject(project)).toEqual([]);

    // Camera defaults, multi-material roofscape, Argos sandstone, window bays, bronze Valopiha balustrades & clock awning
    expect(project.viewDefaults?.bearing).toBe(132);
    expect(project.viewDefaults?.pitch).toBe(56);
    expect(project.buildings[0]?.roof?.sections.length).toBeGreaterThanOrEqual(22);
    expect(project.buildings[0]?.roof?.sections.some(s => s.material === 'glass')).toBe(true);
    expect(project.buildings[0]?.roof?.sections.some(s => s.material === 'brick')).toBe(true);
    expect(project.barriers.some(b => b.kind === 'fence' && b.color === '#7d6748')).toBe(true);
    expect(project.objects.filter(o => o.kind === 'window').length).toBeGreaterThan(450);
    // Composed purely from generic architectural fixture & portal categories (no Stockmann hardcoding in src/)
    expect(project.objects.some(o => o.floorId === null && o.model === 'canopy')).toBe(true);
    expect(project.objects.some(o => o.floorId === null && o.model === 'clock')).toBe(true);
    expect(project.objects.some(o => o.floorId === null && o.model === 'sign')).toBe(true);
    expect(project.objects.some(o => o.model === 'column')).toBe(true);
    expect(project.objects.some(o => o.model === 'vitrine')).toBe(true);
    const doorTypes = new Set(project.objects.filter(o => o.kind === 'door').map(o => o.doorType));
    expect(doorTypes.has('vestibule')).toBe(true);
    expect(doorTypes.has('storefront')).toBe(true);
    expect(doorTypes.has('revolving')).toBe(true);
    expect(doorTypes.has('arch')).toBe(true);

    const svg = exportArchitecturalSvg(project);
    expect(svg).toContain('Valopiha Beauty');
    const pdf = exportArchitecturalPdf(project, { paperSize: 'A3' });
    expect(pdf.length).toBeGreaterThan(5000);
  });

  it('createStockmannDsl() returns the pure compiled project directly with zero post-passes', () => {
    const p = createStockmannDsl();
    expect(p.id).toBe(STOCKMANN_DSL_ID);
    expect(p.dsl?.source).toBe(STOCKMANN_PURE_DSL);
    expect(p.dsl?.authoring).toBe('code');
  });

  it('keeps every interior room, barrier, fixture, and rooftop superstructure cleanly inside the building envelope', () => {
    const STK: [number, number][] = [
      [21.3, -56.7],
      [-15.8, -42.8],
      [-23.8, -34.8],
      [-51.6, 2.5],
      [3.6, 41.9],
      [42.5, 60.5],
      [57.2, 40.2],
      [44.6, 6.3],
    ];
    const INNER_DECK: [number, number][] = [
      [20.44, -52.31],
      [-13.93, -39.51],
      [-21.35, -32.11],
      [-47.01, 2.47],
      [4.04, 39.09],
      [40.03, 56.1],
      [53.66, 37.35],
      [42.21, 6.02],
    ];
    const pointInPoly = (pt: [number, number], poly: [number, number][]) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i]!;
        const [xj, yj] = poly[j]!;
        if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    };
    const signedDist = (pt: [number, number], poly: [number, number][]) => {
      let minD = Infinity;
      for (let i = 0; i < poly.length; i++) {
        const [x1, y1] = poly[i]!;
        const [x2, y2] = poly[(i + 1) % poly.length]!;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const t = Math.max(0, Math.min(1, ((pt[0] - x1) * dx + (pt[1] - y1) * dy) / (dx * dx + dy * dy)));
        minD = Math.min(minD, Math.hypot(pt[0] - (x1 + t * dx), pt[1] - (y1 + t * dy)));
      }
      return pointInPoly(pt, poly) ? minD : -minD;
    };

    const p = createStockmannDsl();
    const juncs = new Map(p.junctions.map(j => [j.id, j.position]));

    for (const obj of p.objects) {
      if (!obj.floorId) continue;
      if (obj.kind === 'room' && obj.rings?.[0]) {
        for (const pt of obj.rings[0]) {
          expect(signedDist(pt, STK), `room "${obj.name}" vertex [${pt}]`).toBeGreaterThanOrEqual(-0.05);
        }
      }
      if (obj.kind === 'fixture') {
        const rad = ((obj.rotation ?? 0) * Math.PI) / 180;
        const c = Math.cos(rad);
        const s = Math.sin(rad);
        const hw = (obj.width + (obj.model === 'sofa' ? 0.9 : 0)) / 2;
        const hd = (obj.depth + (obj.model === 'sofa' ? 1.4 : 0)) / 2;
        for (const [lx, ly] of [
          [-hw, -hd],
          [hw, -hd],
          [hw, hd],
          [-hw, hd],
        ] as [number, number][]) {
          const pt: [number, number] = [obj.position[0] + lx * c - ly * s, obj.position[1] + lx * s + ly * c];
          expect(signedDist(pt, STK), `fixture "${obj.name}" corner [${pt}]`).toBeGreaterThanOrEqual(0.3);
        }
      }
    }

    for (const b of p.barriers) {
      if (!b.floorId) continue;
      for (const id of [b.startId, b.endId]) {
        const pt = juncs.get(id)!;
        expect(signedDist(pt, STK), `barrier "${b.name}" endpoint [${pt}]`).toBeGreaterThanOrEqual(-0.05);
      }
    }

    // Rooftop superstructures sitting on or above the 42.2 m inner zinc deck must stay strictly inside INNER_DECK
    for (const sec of p.buildings[0]?.roof?.sections ?? []) {
      if (sec.eave < 42.19) continue;
      for (const pt of sec.footprint) {
        expect(signedDist(pt, INNER_DECK), `roof section at eave=${sec.eave} vertex [${pt}]`).toBeGreaterThanOrEqual(
          -0.01,
        );
      }
    }
  });
});
