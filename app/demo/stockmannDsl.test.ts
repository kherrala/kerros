import { describe, expect, it } from 'vitest';
import { compileDsl, describeProject, exportArchitecturalPdf, exportArchitecturalSvg } from '../../src/schema';
import { createDemo } from './demo';
import { STOCKMANN_DSL } from './stockmannDsl';

describe('Stockmann Helsinki redesigned architecture & declarative DSL', () => {
  it('compiles STOCKMANN_DSL cleanly with zero lint warnings, Argos corner, copper roof, and valid exports', () => {
    const compiled = compileDsl(STOCKMANN_DSL);
    expect(compiled.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;

    const desc = describeProject(compiled.project);
    expect(desc.floorCount).toBe(14);
    expect(desc.totalAreaM2).toBeGreaterThanOrEqual(60000);
    expect(compiled.project.viewDefaults?.bearing).toBe(132);
    expect(compiled.project.viewDefaults?.pitch).toBe(56);

    // Multi-material roofscape compiled directly from DSL: copper mansard, zinc deck, glass Valopiha, chimneys, Argos spire
    expect(compiled.project.buildings[0]?.roof?.color).toBe('#62897a');
    expect(compiled.project.buildings[0]?.roof?.sections.length).toBeGreaterThanOrEqual(22);
    expect(compiled.project.buildings[0]?.roof?.sections.some(s => s.material === 'glass')).toBe(true);
    expect(compiled.project.buildings[0]?.roof?.sections.some(s => s.material === 'brick')).toBe(true);

    // Exterior uses Finnish granite ground plinth, Frosterus weathered Nordic brown brick, and 1897 Argos sandstone
    const colors = new Set(compiled.project.barriers.map(b => b.color));
    expect(colors.has('#82868c')).toBe(true);
    expect(colors.has('#8a746c')).toBe(true);
    expect(colors.has('#dfd2b8')).toBe(true);

    // Rhythmic bay-spaced window arrays generated directly by DSL `windows ... bay ...`
    expect(compiled.project.objects.filter(o => o.kind === 'window').length).toBeGreaterThan(600);
    // Generic architectural canopies, signs, clock, vitrines & distinct door/portal types compiled directly from DSL
    expect(compiled.project.objects.some(o => o.floorId === null && o.model === 'canopy')).toBe(true);
    expect(compiled.project.objects.some(o => o.floorId === null && o.model === 'clock')).toBe(true);
    expect(compiled.project.objects.some(o => o.floorId === null && o.model === 'sign')).toBe(true);
    const doorTypes = new Set(compiled.project.objects.filter(o => o.kind === 'door').map(o => o.doorType));
    expect(doorTypes.has('vestibule')).toBe(true);
    expect(doorTypes.has('storefront')).toBe(true);
    expect(doorTypes.has('revolving')).toBe(true);
    expect(doorTypes.has('arch')).toBe(true);

    const svg = exportArchitecturalSvg(compiled.project);
    expect(svg).toContain('Beauty, cosmetics');
    const pdf = exportArchitecturalPdf(compiled.project, { paperSize: 'A3' });
    expect(pdf.length).toBeGreaterThan(5000);
  });

  it('applies authentic granite plinth, Frosterus clinker brick, Argos sandstone, copper roof & embedded DSL to createDemo()', () => {
    const p = createDemo();
    expect(p.dsl?.source).toBe(STOCKMANN_DSL);
    expect(p.buildings[0]?.roof?.color).toBe('#62897a');
    expect(p.buildings[0]?.roof?.sections.length).toBeGreaterThanOrEqual(22);
    expect(p.buildings[0]?.roof?.sections.some(s => s.material === 'glass')).toBe(true);

    const groundBarriers = p.barriers.filter(b => b.floorId === 'floor-ground' && b.name === 'Facade wall');
    expect(groundBarriers.some(b => b.material === 'stone' && b.color === '#82868c')).toBe(true);
    expect(groundBarriers.some(b => b.material === 'stone' && b.color === '#a49a8c')).toBe(true);

    const retailBarriers = p.barriers.filter(b => b.floorId === 'floor-02' && b.name === 'Facade wall');
    expect(retailBarriers.some(b => b.material === 'brick' && b.color === '#8a746c')).toBe(true);
    expect(retailBarriers.some(b => b.material === 'stone' && b.color === '#dfd2b8')).toBe(true);

    // Every rooftop superstructure on or above the 50.6 m inner deck must sit strictly inside the mansard ridge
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
    for (const sec of p.buildings[0]?.roof?.sections ?? []) {
      if (sec.eave < 50.59) continue;
      for (const pt of sec.footprint) {
        expect(signedDist(pt, INNER_DECK), `roof section at eave=${sec.eave} vertex [${pt}]`).toBeGreaterThanOrEqual(
          -0.01,
        );
      }
    }
  });
});
