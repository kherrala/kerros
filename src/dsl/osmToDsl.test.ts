import { describe, expect, it } from 'vitest';
import { validateProject } from '../model/validate';
import { compileDsl } from './compiler';
import { projectToDsl } from './decompile';
import { generateDslFromOsm, type OsmBuildingContext } from './osmToDsl';
import { type OverpassElement, parseOverpassElements } from './overpass';

// Real surveyed footprint of Tampere Market Hall / commercial block along Hämeenkatu
const TAMPERE_BLOCK: [number, number][] = [
  [23.7586, 61.4979],
  [23.7595, 61.4979],
  [23.7595, 61.4976],
  [23.7586, 61.4976],
];

describe('OSM-to-DSL algorithmic building generator', () => {
  it('keeps a tall building compact while preserving all storeys, courtyard walls and access', () => {
    const ring: [number, number][] = Array.from({ length: 24 }, (_, i) => [
      23.75905 + 0.00055 * Math.cos((i * Math.PI) / 12),
      61.49775 + 0.00026 * Math.sin((i * Math.PI) / 12),
    ]);
    const courtyard: [number, number][] = TAMPERE_BLOCK.map(([x, y]) => [(x + 23.75905) / 2, (y + 61.49775) / 2]);
    const generate = (storeys: number) =>
      generateDslFromOsm({
        footprintLngLat: ring,
        fallback: { name: 'Tower', storeys },
        osm: {
          building: {
            id: 42,
            ring,
            holes: [courtyard],
            tags: { building: 'apartments', 'building:levels:underground': '2' },
          },
          parts: [],
          entrances: [],
          indoorRooms: [],
          indoorNodes: [],
        },
      });
    const short = generate(4);
    const tall = generate(18);
    if (!short.compiled.ok || !tall.compiled.ok)
      throw Error(JSON.stringify([short.compiled.diagnostics, tall.compiled.diagnostics]));
    expect(tall.dsl.split('\n').length).toBe(short.dsl.split('\n').length);
    expect(tall.dsl.length).toBeLessThan(6000);
    expect(tall.dsl.match(/hole in /g)).toHaveLength(1);
    expect(tall.dsl.match(/fixture column /g)).toHaveLength(1);
    expect(tall.dsl).toContain('for level in 2..18');
    const p = tall.compiled.project;
    expect(p.floors).toHaveLength(20);
    expect(p.floors.at(-1)?.elevation).toBeCloseTo(3.3 + 16 * 3.2);
    expect(p.buildings[0].roof?.floorId).toBe('f:f18');
    expect(p.barriers).toHaveLength(20 * (24 + 4));
    for (const f of p.floors) {
      const hall = p.objects.find(o => o.floorId === f.id && o.kind === 'room');
      expect(hall?.rings).toHaveLength(2);
      expect(hall?.color).toBe(f.elevation < 0 ? '#dcd8cf' : '#cdb38d');
      const windows = p.objects.filter(o => o.floorId === f.id && o.kind === 'window');
      expect(windows.length > 0).toBe(f.elevation >= 0);
    }
    expect(p.objects.find(o => o.kind === 'stairs')?.servedFloorIds).toEqual(p.floors.map(f => f.id));
    expect(p.portals?.some(portal => portal.openingId === 'o:f1:d_ent_0')).toBe(true);
    expect(() => validateProject(p)).not.toThrow();
  });

  it('splits repeated storeys at mapped indoor details without copying them onto other floors', () => {
    const result = generateDslFromOsm({
      footprintLngLat: TAMPERE_BLOCK,
      fallback: { name: 'Block', storeys: 8 },
      osm: {
        building: { id: 123, ring: TAMPERE_BLOCK, tags: { building: 'office' } },
        parts: [],
        entrances: [],
        indoorRooms: [],
        indoorNodes: [{ id: 321, position: [23.759, 61.49775], tags: { level: '3', name: 'Cafe' } }],
        indoorWalls: [
          {
            id: 322,
            path: [
              [23.7588, 61.4978],
              [23.759, 61.4978],
            ],
            tags: { level: '4' },
          },
        ],
      },
    });
    if (!result.compiled.ok) throw Error(JSON.stringify(result.compiled.diagnostics));
    expect(result.dsl).toContain('for level in 2..3');
    expect(result.dsl).toContain('for level in 6..8');
    const p = result.compiled.project;
    expect(p.objects.filter(o => o.name === 'Cafe').map(o => o.floorId)).toEqual(['f:f4']);
    expect(p.barriers.filter(w => w.thickness === 0.16).map(w => w.floorId)).toEqual(['f:f5']);
    expect(p.floors.map(f => f.code)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  it('generates valid, compilable Kerros DSL from basemap footprint alone (offline fallback)', () => {
    const res = generateDslFromOsm({
      footprintLngLat: TAMPERE_BLOCK,
      fallback: { name: 'Hämeenkatu 19', storeys: 4, sourceId: 'mml-12345' },
      osm: null,
    });

    expect(
      res.compiled.ok,
      !res.compiled.ok
        ? res.compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')
        : '',
    ).toBe(true);
    if (!res.compiled.ok) return;
    expect(res.summary.source).toBe('basemap');
    expect(res.summary.storeys).toBe(4);
    expect(res.summary.entranceCount).toBe(1);
    const project = res.compiled.project;
    expect(project.buildings[0]?.sourceId).toBe('mml-12345');
    expect(() => validateProject(JSON.parse(JSON.stringify(project)))).not.toThrow();
    expect(res.dsl).toContain('template facade_shell');
    expect(res.dsl).toContain('windows "Facade glazing"');
  });

  it('enriches the DSL with OSM S3DB building:part towers, roofs, entrances, basements, and indoor rooms', () => {
    const osm: OsmBuildingContext = {
      building: {
        id: 1001,
        tags: {
          name: 'Tampereen Kauppahalli',
          building: 'retail',
          'building:levels': '3',
          'building:levels:underground': '1',
          'building:material': 'brick',
          'building:colour': '#9b5849',
          'roof:shape': 'gabled',
          'roof:material': 'copper',
          start_date: '1901',
          architect: 'Hjalmar Åberg',
        },
        ring: TAMPERE_BLOCK,
      },
      parts: [
        {
          id: 1002,
          tags: {
            name: 'Clock Pavilion',
            'building:part': 'yes',
            height: '24',
            'building:material': 'brick',
            'roof:shape': 'pyramidal',
          },
          ring: [
            [23.7587, 61.49788],
            [23.7589, 61.49788],
            [23.7589, 61.49776],
            [23.7587, 61.49776],
          ],
        },
      ],
      entrances: [
        { id: 2001, tags: { entrance: 'main', name: 'Hämeenkatu Main Portal' }, position: [23.75905, 61.4979] },
        { id: 2002, tags: { entrance: 'yes', door: 'revolving', ref: 'B' }, position: [23.75905, 61.4976] },
      ],
      indoorRooms: [
        {
          id: 3001,
          tags: { indoor: 'room', level: '0', name: 'Central Market Hall', shop: 'deli' },
          ring: [
            [23.7588, 61.49782],
            [23.7593, 61.49782],
            [23.7593, 61.49768],
            [23.7588, 61.49768],
          ],
        },
      ],
      indoorNodes: [
        { id: 4001, tags: { shop: 'bakery', name: 'Kauppahalli Bakery', level: '0' }, position: [23.7591, 61.49775] },
      ],
    };

    const res = generateDslFromOsm({
      footprintLngLat: TAMPERE_BLOCK,
      fallback: { name: 'City building', storeys: 2, sourceId: 'mml-999' },
      osm,
    });

    expect(
      res.compiled.ok,
      !res.compiled.ok
        ? res.compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')
        : '',
    ).toBe(true);
    if (!res.compiled.ok) return;
    expect(res.buildingName).toBe('Tampereen Kauppahalli');
    expect(res.summary.source).toBe('osm+basemap');
    expect(res.summary.storeys).toBe(3);
    expect(res.summary.underground).toBe(1);
    expect(res.summary.partCount).toBe(1);
    expect(res.summary.entranceCount).toBe(2);
    expect(res.summary.indoorRoomCount).toBe(1);
    expect(res.summary.roofShape).toBe('gabled');

    const p = res.compiled.project;
    expect(() => validateProject(JSON.parse(JSON.stringify(p)))).not.toThrow();
    // Underground -1 + 3 interior storeys = 4 floors; elevated building:part lives cleanly in building.parts
    expect(p.floors).toHaveLength(4);
    expect(p.buildings[0]?.sourceId).toBe('mml-999');
    expect(p.buildings[0]?.metadata).toMatchObject({
      osm: 'way/1001',
      year: 1901,
      architect: 'Hjalmar Åberg',
    });
    expect(p.buildings[0]?.parts).toHaveLength(1);
    expect(p.buildings[0]?.parts?.[0]?.name).toBe('Clock Pavilion');
    expect(p.objects.some(o => o.kind === 'door' && o.doorType === 'vestibule')).toBe(true);
    expect(p.objects.some(o => o.kind === 'door' && o.doorType === 'revolving')).toBe(true);
    expect(p.objects.some(o => o.model === 'canopy')).toBe(true);
    expect(p.objects.some(o => o.model === 'sign' && o.name === 'TAMPEREEN KAUPPAHALLI')).toBe(true);
    expect(p.objects.some(o => o.kind === 'room' && o.name === 'Central Market Hall')).toBe(true);
    expect(p.objects.some(o => o.kind === 'poi' && o.name === 'Kauppahalli Bakery')).toBe(true);
    expect(p.buildings[0]?.roof?.sections.length).toBeGreaterThanOrEqual(2);
    expect(p.buildings[0]?.roof?.sections[0]?.material).toBe('copper');
  });

  it('compiles and round-trips OSM-native DSL extensions: source, meta, parts, skillion/dome/onion roofs, facade materials, and SIT attributes', () => {
    const osm: OsmBuildingContext = {
      building: {
        id: 5501,
        tags: {
          name: 'Glass Pavilion',
          building: 'museum',
          'building:levels': '2',
          'building:material': 'glass',
          'roof:shape': 'skillion',
          'roof:direction': 'S',
          'roof:material': 'zinc',
          wheelchair: 'yes',
        },
        ring: TAMPERE_BLOCK,
      },
      parts: [
        {
          id: 5502,
          tags: {
            name: 'Glass Rotunda',
            'building:part': 'yes',
            height: '18',
            'building:material': 'metal',
            'roof:shape': 'dome',
            'roof:material': 'glass',
          },
          ring: [
            [23.7587, 61.49788],
            [23.75895, 61.49788],
            [23.75895, 61.49772],
            [23.7587, 61.49772],
          ],
        },
        {
          id: 5503,
          tags: {
            name: 'Corner Spire',
            'building:part': 'yes',
            min_height: '8.5',
            height: '20',
            'building:material': 'concrete',
            'roof:shape': 'onion',
            'roof:material': 'copper',
          },
          ring: [
            [23.7592, 61.49788],
            [23.7594, 61.49788],
            [23.7594, 61.49775],
            [23.7592, 61.49775],
          ],
        },
      ],
      entrances: [
        {
          id: 5601,
          tags: { entrance: 'main', wheelchair: 'yes', access: 'public' },
          position: [23.75905, 61.4979],
        },
      ],
      indoorRooms: [
        {
          id: 5701,
          tags: { indoor: 'room', level: '0;1', name: 'Double-Height Atrium' },
          ring: [
            [23.7588, 61.49782],
            [23.7593, 61.49782],
            [23.7593, 61.49768],
            [23.7588, 61.49768],
          ],
        },
      ],
      indoorWalls: [
        {
          id: 5702,
          tags: { indoor: 'wall', level: '0' },
          path: [
            [23.7589, 61.4978],
            [23.7592, 61.4978],
          ],
        },
      ],
      indoorNodes: [],
    };

    const res = generateDslFromOsm({
      footprintLngLat: TAMPERE_BLOCK,
      fallback: { name: 'Glass Pavilion', storeys: 2, sourceId: 98765 },
      osm,
    });

    expect(
      res.compiled.ok,
      !res.compiled.ok
        ? res.compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')
        : '',
    ).toBe(true);
    if (!res.compiled.ok) return;
    const p = res.compiled.project;
    expect(() => validateProject(JSON.parse(JSON.stringify(p)))).not.toThrow();
    expect(p.buildings[0]?.sourceId).toBe(98765);
    expect(p.buildings[0]?.exteriorPreset).toBe('glass');
    expect(p.buildings[0]?.parts).toHaveLength(2);
    expect(p.buildings[0]?.parts?.map(pt => pt.material).sort()).toEqual(['concrete', 'metal']);

    const roofShapes = p.buildings[0]?.roof?.sections.map(s => s.shape);
    expect(roofShapes).toContain('skillion');
    expect(roofShapes).toContain('dome');
    expect(roofShapes).toContain('onion');

    const entrance = p.objects.find(o => o.kind === 'door');
    expect(entrance?.metadata).toMatchObject({ wheelchair: 'yes', access: 'public' });

    const atrium = p.objects.find(o => o.kind === 'room' && o.name === 'Double-Height Atrium');
    expect(Array.isArray(atrium?.metadata?.spans)).toBe(true);
    expect((atrium?.metadata?.spans as string[]).length).toBe(2);

    // Decompile -> recompile round-trip preserves sourceId, metadata, and building parts
    const roundTripDsl = projectToDsl(p);
    expect(roundTripDsl).toContain('source 98765');
    expect(roundTripDsl).toContain('part ');
    const rt = compileDsl(roundTripDsl);
    expect(
      rt.ok,
      !rt.ok ? rt.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n') : '',
    ).toBe(true);
    if (rt.ok) {
      expect(rt.project.buildings[0]?.sourceId).toBe(98765);
      expect(rt.project.buildings[0]?.parts).toHaveLength(2);
    }
  });

  it('parses Overpass node/way elements and ignores neighboring buildings outside the clicked footprint', () => {
    const elements: OverpassElement[] = [
      // Clicked target building nodes
      { type: 'node' as const, id: 1, lon: 23.7586, lat: 61.4979 },
      { type: 'node' as const, id: 2, lon: 23.7595, lat: 61.4979 },
      { type: 'node' as const, id: 3, lon: 23.7595, lat: 61.4976 },
      { type: 'node' as const, id: 4, lon: 23.7586, lat: 61.4976 },
      // Far neighbor building nodes (~120 m away)
      { type: 'node' as const, id: 11, lon: 23.762, lat: 61.4979 },
      { type: 'node' as const, id: 12, lon: 23.763, lat: 61.4979 },
      { type: 'node' as const, id: 13, lon: 23.763, lat: 61.4976 },
      { type: 'node' as const, id: 14, lon: 23.762, lat: 61.4976 },
      // Entrance on target building
      { type: 'node' as const, id: 20, lon: 23.759, lat: 61.4979, tags: { entrance: 'main' } },
      // Target building way
      {
        type: 'way' as const,
        id: 100,
        nodes: [1, 2, 3, 4, 1],
        tags: { building: 'commercial', name: 'Target Block', 'building:levels': '5' },
      },
      // Neighbor building way
      {
        type: 'way' as const,
        id: 101,
        nodes: [11, 12, 13, 14, 11],
        tags: { building: 'apartments', name: 'Neighbor Block' },
      },
    ];

    const ctx = parseOverpassElements(elements, TAMPERE_BLOCK);
    expect(ctx.building?.tags.name).toBe('Target Block');
    expect(ctx.entrances).toHaveLength(1);
    expect(ctx.entrances[0]?.tags.entrance).toBe('main');
  });

  it('appends multiple consecutive OSM buildings into one shared-origin multi-building DSL project', () => {
    const first = generateDslFromOsm({
      footprintLngLat: TAMPERE_BLOCK,
      fallback: { name: 'Building One', storeys: 3, sourceId: 'mml-b1' },
      osm: null,
    });
    expect(first.compiled.ok).toBe(true);
    if (!first.compiled.ok) return;

    const neighborBlock: [number, number][] = [
      [23.7598, 61.4979],
      [23.7606, 61.4979],
      [23.7606, 61.4976],
      [23.7598, 61.4976],
    ];
    const second = generateDslFromOsm({
      footprintLngLat: neighborBlock,
      fallback: { name: 'Building Two', storeys: 5, sourceId: 'mml-b2' },
      osm: null,
      appendTo: { existingDsl: first.dsl, origin: first.origin },
    });
    expect(
      second.compiled.ok,
      !second.compiled.ok
        ? second.compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')
        : '',
    ).toBe(true);
    if (!second.compiled.ok) return;

    expect(second.appended).toBe(true);
    expect(second.origin).toEqual(first.origin);
    const p2 = second.compiled.project;
    expect(p2.buildings).toHaveLength(2);
    expect(p2.buildings.map(b => b.sourceId)).toEqual(['mml-b1', 'mml-b2']);
    expect(p2.floors).toHaveLength(8);
    expect(() => validateProject(JSON.parse(JSON.stringify(p2)))).not.toThrow();

    // Append a 3rd building with a duplicate name + an out-of-bounds MML hole to verify key deduplication & hole safety
    const thirdBlock: [number, number][] = [
      [23.7574, 61.4979],
      [23.7582, 61.4979],
      [23.7582, 61.4976],
      [23.7574, 61.4976],
    ];
    const bogusHole: [number, number][] = [
      [23.7573, 61.49795],
      [23.7583, 61.49795],
      [23.7583, 61.49755],
      [23.7573, 61.49755],
    ];
    const third = generateDslFromOsm({
      footprintLngLat: thirdBlock,
      holesLngLat: [bogusHole],
      fallback: { name: 'Building Two', storeys: 2, sourceId: 'mml-b3' },
      osm: null,
      appendTo: { existingDsl: second.dsl, origin: second.origin },
    });
    expect(
      third.compiled.ok,
      !third.compiled.ok
        ? third.compiled.diagnostics.map(d => `L${d.line}:${d.column} [${d.code}] ${d.message}`).join('\n')
        : '',
    ).toBe(true);
    if (!third.compiled.ok) return;
    expect(third.compiled.project.buildings).toHaveLength(3);
    expect(third.compiled.project.buildings.map(b => b.sourceId)).toEqual(['mml-b1', 'mml-b2', 'mml-b3']);
  });

  it('uses polygon IoU to reject touching row-house neighbors and aggregates S3DB building:part metadata', () => {
    // Clicked building is a 4-vertex rectangle; adjacent touching neighbor shares the eastern wall with
    // dense vertices overlapping by ~1m (a classic party-wall offset between MML and OSM).
    const elements: OverpassElement[] = [
      // Clicked target (4 vertices)
      { type: 'node', id: 1, lon: 23.7586, lat: 61.4979 },
      { type: 'node', id: 2, lon: 23.7595, lat: 61.4979 },
      { type: 'node', id: 3, lon: 23.7595, lat: 61.4976 },
      { type: 'node', id: 4, lon: 23.7586, lat: 61.4976 },
      // Touching neighbor overlapping by 0.00002 deg (~1m) with 6 vertices along the shared wall
      { type: 'node', id: 10, lon: 23.75948, lat: 61.4979 },
      { type: 'node', id: 11, lon: 23.75948, lat: 61.49784 },
      { type: 'node', id: 12, lon: 23.75948, lat: 61.49778 },
      { type: 'node', id: 13, lon: 23.75948, lat: 61.49772 },
      { type: 'node', id: 14, lon: 23.75948, lat: 61.49766 },
      { type: 'node', id: 15, lon: 23.75948, lat: 61.4976 },
      { type: 'node', id: 16, lon: 23.7604, lat: 61.4976 },
      { type: 'node', id: 17, lon: 23.7604, lat: 61.4979 },
      // Dominant building:part inside Target carrying real S3DB levels/material/roof tags
      { type: 'node', id: 21, lon: 23.7587, lat: 61.49787 },
      { type: 'node', id: 22, lon: 23.7594, lat: 61.49787 },
      { type: 'node', id: 23, lon: 23.7594, lat: 61.49763 },
      { type: 'node', id: 24, lon: 23.7587, lat: 61.49763 },
      // Outer building omits levels/material/roof — only has name!
      {
        type: 'way',
        id: 200,
        nodes: [1, 2, 3, 4, 1],
        tags: { building: 'public', name: 'Granite Theatre' },
      },
      {
        type: 'way',
        id: 201,
        nodes: [10, 11, 12, 13, 14, 15, 16, 17, 10],
        tags: { building: 'apartments', name: 'Wrong Neighbor', 'building:levels': '3' },
      },
      {
        type: 'way',
        id: 202,
        nodes: [21, 22, 23, 24, 21],
        tags: {
          'building:part': 'yes',
          'building:levels': '6',
          'building:material': 'stone',
          'roof:shape': 'hipped',
          'roof:material': 'slate',
        },
      },
    ];

    const ctx = parseOverpassElements(elements, TAMPERE_BLOCK);
    expect(ctx.building?.tags.name).toBe('Granite Theatre');
    expect(ctx.matchIoU).toBeGreaterThan(0.95);
    expect(ctx.parts).toHaveLength(1);

    const res = generateDslFromOsm({
      footprintLngLat: TAMPERE_BLOCK,
      fallback: { name: 'Public building', storeys: 2 },
      osm: ctx,
    });
    expect(res.compiled.ok).toBe(true);
    // Inherited 6 storeys, limestone exterior, and hipped slate roof from dominant S3DB building:part!
    expect(res.summary.storeys).toBe(6);
    expect(res.summary.roofShape).toBe('hipped');
    expect(res.dsl).toContain('material slate');
  });
});
