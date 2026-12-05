import { describe, expect, it } from 'vitest';
import {
  copyProject,
  describeProject,
  exportArchitecturalPdf,
  exportArchitecturalSvg,
  exportProject,
  importProject,
  lintProject,
  parseExport,
  type AssetRepository,
} from '../../src/schema';
import { CASTLE_DSL, createCastle } from './castle';
import { CASTLE_ID } from './ids';

const memoryAssets = (): AssetRepository => {
  const map = new Map<string, Blob>();
  return {
    get: async id => map.get(id),
    put: async (id, blob) => {
      map.set(id, blob);
    },
    delete: async id => {
      map.delete(id);
    },
  };
};

describe('Code-first projects & Olavinlinna Castle sample', () => {
  it('compiles the 4-storey real-footprint Olavinlinna castle with embedded DSL, zero lint warnings, and valid drawings', () => {
    const castle = createCastle();
    expect(castle.id).toBe(CASTLE_ID);
    expect(castle.dsl).toEqual({ source: CASTLE_DSL, authoring: 'code' });

    const desc = describeProject(castle);
    expect(desc.floorCount).toBe(4);
    expect(desc.spaceCount).toBeGreaterThanOrEqual(30);
    expect(desc.totalAreaM2).toBeGreaterThanOrEqual(7000);
    expect(desc.vertical.length).toBe(3);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);
    expect(lintProject(castle)).toEqual([]);
    // Open-air courtyard sits on outdoor site so every courtyard-facing castle wall renders as exterior masonry
    expect(castle.objects.find(o => o.name === 'Iso linnanpiha (Great Courtyard)')?.floorId).toBeNull();
    // 3D round tower spires & gabled hall/bastion roofs compiled onto the castle building
    expect(castle.buildings[0]?.roof?.sections.length).toBeGreaterThanOrEqual(14);
    expect(castle.initialFloorId).toBeNull();
    expect(castle.viewDefaults).toEqual({
      basemap: 'host',
      cityBuildings: false,
      cadastre: false,
      lighting: 'day',
      mode: '3d',
    });

    // Architectural SVG & multi-page PDF exports succeed cleanly on curved/non-orthogonal geometry
    const svg = exportArchitecturalSvg(castle, { allFloors: true });
    expect(svg).toContain('Kuninkaansali');
    expect(svg).toContain('Paksu bastioni');
    const pdf = exportArchitecturalPdf(castle, { allFloors: true, paperSize: 'A3' });
    expect(pdf.length).toBeGreaterThan(5000);
  });

  it('persists code-first DSL through exportProject, importProject, parseExport, and copyProject', async () => {
    const castle = createCastle();
    const assets = memoryAssets();
    const json = await exportProject(castle, assets);
    const parsed = parseExport(json);
    expect(parsed.project.dsl).toEqual({ source: CASTLE_DSL, authoring: 'code' });

    const imported = await importProject(json, assets);
    expect(imported.id).not.toBe(castle.id);
    expect(imported.dsl).toEqual({ source: CASTLE_DSL, authoring: 'code' });

    const copied = copyProject(castle);
    expect(copied.dsl).toEqual({ source: CASTLE_DSL, authoring: 'code' });
  });
});
