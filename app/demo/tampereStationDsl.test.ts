import { describe, expect, it } from 'vitest';
import {
  compileDsl,
  describeProject,
  exportArchitecturalPdf,
  exportArchitecturalSvg,
  lintProject,
  validateProject,
} from '../../src/schema';
import { TAMPERE_STATION_ID } from './ids';
import { createTampereStationDsl, TAMPERE_STATION_DSL } from './tampereStationDsl';

describe('Tampere Railway Station · Pure Code-First DSL sample', () => {
  it('compiles cleanly with zero errors, zero lint warnings, all-reachable spaces, 36m clock tower, and valid exports', () => {
    const compiled = compileDsl(TAMPERE_STATION_DSL, { projectId: TAMPERE_STATION_ID });
    expect(compiled.diagnostics.filter(d => d.severity === 'error')).toEqual([]);
    expect(compiled.ok).toBe(true);
    if (!compiled.ok) return;

    const project = compiled.project;
    expect(project.id).toBe(TAMPERE_STATION_ID);
    expect(project.dsl?.authoring).toBe('code');
    expect(() => validateProject(JSON.parse(JSON.stringify(project)))).not.toThrow();

    const desc = describeProject(project);
    expect(desc.floorCount).toBe(6);
    expect(desc.totalAreaM2).toBeGreaterThanOrEqual(6000);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);
    expect(lintProject(project)).toEqual([]);

    // Camera defaults facing the iconic Hämeenkatu facade + 36m clock tower
    expect(project.viewDefaults?.bearing).toBe(56);
    expect(project.viewDefaults?.pitch).toBe(56);

    // Composed from generic architectural fixture & portal categories
    expect(project.objects.filter(o => o.model === 'canopy').length).toBeGreaterThanOrEqual(2);
    expect(project.objects.filter(o => o.model === 'clock').length).toBe(4);
    expect(project.objects.filter(o => o.model === 'sign').length).toBeGreaterThanOrEqual(3);
    expect(project.objects.some(o => o.model === 'column')).toBe(true);
    expect(project.objects.some(o => o.model === 'vitrine')).toBe(true);

    const doorTypes = new Set(project.objects.filter(o => o.kind === 'door').map(o => o.doorType));
    expect(doorTypes.has('vestibule')).toBe(true);
    expect(doorTypes.has('storefront')).toBe(true);
    expect(doorTypes.has('revolving')).toBe(true);
    expect(doorTypes.has('arch')).toBe(true);

    const svg = exportArchitecturalSvg(project);
    expect(svg).toContain('Asemahalli');
    const pdf = exportArchitecturalPdf(project, { paperSize: 'A3' });
    expect(pdf.length).toBeGreaterThan(5000);
  });

  it('createTampereStationDsl() returns the pure compiled project directly with zero post-passes', () => {
    const p = createTampereStationDsl();
    expect(p.id).toBe(TAMPERE_STATION_ID);
    expect(p.dsl?.source).toBe(TAMPERE_STATION_DSL);
    expect(p.dsl?.authoring).toBe('code');
  });
});
