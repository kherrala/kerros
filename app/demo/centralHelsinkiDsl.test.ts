import { describe, expect, it } from 'vitest';
import { floorArrival, walkingWallRings } from '../../src/map/walkSurfaces';
import { pointInRing } from '../../src/model/geometry';
import { spaceAt } from '../../src/model/spaces';
import { compileDsl, projectToDsl } from '../../src/dsl';
import { CENTRAL_HELSINKI_DSL, createCentralHelsinkiDsl } from './centralHelsinkiDsl';

describe('Central Helsinki · Railway District multi-building DSL', () => {
  it('lands inside every floor when switching from the square, including the U-shaped station', () => {
    const project = createCentralHelsinkiDsl();
    for (const floor of project.floors) {
      const position = floorArrival(project, floor.id, [0, 0]);
      expect(spaceAt(project, floor.id, position), floor.name).toBeTruthy();
    }
  });

  it('keeps street walls solid, the station arch open and outdoor arrivals in the square', () => {
    const project = createCentralHelsinkiDsl();
    const walls = walkingWallRings(project, null);
    expect(walls.some(r => pointInRing([-120, -52.27], r))).toBe(true);
    expect(walls.some(r => pointInRing([-128, -52.25], r))).toBe(false);
    const plaza = floorArrival(project, null, [-128, -24]);
    expect(spaceAt(project, null, plaza)?.kind).toBe('parcel');
  });

  it('compiles all 23 landmarks including complete U-shaped Railway Station, East Wing, and Train Shed cleanly', () => {
    const t0 = performance.now();
    const compiled = compileDsl(CENTRAL_HELSINKI_DSL);
    const compileMs = performance.now() - t0;
    expect(compiled.ok, compiled.diagnostics.map(d => `${d.severity}:${d.line}:${d.message}`).join('\n')).toBe(true);
    expect(compiled.diagnostics.filter(d => d.severity === 'error')).toHaveLength(0);
    expect(compileMs).toBeLessThan(2000);

    const doc = createCentralHelsinkiDsl();
    expect(doc.buildings).toHaveLength(23);
    expect(doc.buildings.map(b => b.name)).toContain('Helsingin päärautatieasema');
    expect(doc.buildings.map(b => b.name)).toContain('Rautatieasema · Itäsiipi (Grand Central)');
    expect(doc.buildings.map(b => b.name)).toContain('Postitalo');
    expect(doc.buildings.map(b => b.name)).toContain('Sanomatalo');
    expect(doc.buildings.map(b => b.name)).toContain('Helsingin keskustakirjasto Oodi');
    expect(doc.buildings.map(b => b.name)).toContain('Sokos · Hotel Vaakuna');
    expect(doc.buildings.map(b => b.name)).toContain('Suomen Kansallisteatteri');
    expect(doc.buildings.map(b => b.name)).toContain('Ateneum Art Museum');

    // Verify first-class OSM building metadata and architectural massing parts
    const station = doc.buildings.find(b => b.name === 'Helsingin päärautatieasema')!;
    expect(station.sourceId).toBe('osm:way/122595198');
    expect(station.metadata?.architect).toBe('Eliel Saarinen');
    expect(station.parts?.length).toBe(3);

    const eastWing = doc.buildings.find(b => b.name === 'Rautatieasema · Itäsiipi (Grand Central)')!;
    expect(eastWing.sourceId).toBe('osm:way/655097862');
    expect(eastWing.metadata?.architect).toBe('Eliel Saarinen');

    const theatre = doc.buildings.find(b => b.name === 'Suomen Kansallisteatteri')!;
    expect(theatre.parts?.length).toBe(3);

    // Verify diverse roof shapes across the district (pitched, dome, onion, skillion)
    const shapes = new Set(doc.buildings.flatMap(b => b.roof?.sections.map(s => s.shape ?? 'pitched') ?? []));
    expect(shapes.has('pitched')).toBe(true);
    expect(shapes.has('dome')).toBe(true);
    expect(shapes.has('onion')).toBe(true);
    expect(shapes.has('skillion')).toBe(true);

    // Verify round-trip decompile -> re-compile
    const roundTripped = compileDsl(projectToDsl(doc));
    expect(roundTripped.ok, roundTripped.diagnostics.map(d => d.message).join('\n')).toBe(true);
    if (roundTripped.ok) expect(roundTripped.project.buildings).toHaveLength(23);
  });
});
