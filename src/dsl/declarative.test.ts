import { describe, expect, it } from 'vitest';
import { compileDsl, describeProject, exportArchitecturalPdf, exportArchitecturalSvg, lintProject } from '../schema';

describe('Declarative Kerros DSL features', () => {
  it('supports structural grid, span placement, door between rooms, opening between rooms, and room-anchored fixtures', () => {
    const src = `
      project "Declarative Home" {
        facing east
        basemap plan
      }

      grid x [0, 5.5m, 9.0m] y [0, 4.5m, 6.5m, 10.0m]

      floor ground "Ground Floor" elevation 0m height 3.0m {
        room living "Living Room" grid (0..1, 0..1) material oak
        room kitchen "Kitchen" grid (1..2, 0..1) material tile
        room hall "Hall" above [living, kitchen] depth 2.0m material terrazzo
        room bed1 "Master Bedroom" above hall align start size 4.5m x 3.5m material oak
        room bed2 "Bedroom 2" right-of bed1 size 4.5m x 3.5m material oak

        # Relationship-first openings (zero coordinate arithmetic!)
        opening between living and kitchen width 3.2m
        door entry "Front" on hall.west at 50% width 0.95m swing in
        door between hall and living width 0.9m swing into living
        door between hall and bed1 width 0.85m swing into bed1
        door between hall and bed2 width 0.85m swing into bed2

        # Daylight windows
        window on living.south at 50% width 2.4m
        window on kitchen.south at 50% width 1.6m
        window on bed1.north at 50% width 1.6m
        window on bed2.north at 50% width 1.6m

        # Room-anchored fixtures
        fixture sofa "Main Sofa" in living against west at 50% size 2.2m x 0.9m
        fixture counter "Kitchen Counter" in kitchen against east at 50% size 2.6m x 0.65m
        fixture bed "Master Bed" in bed1 against north at 50% size 1.8m x 2.0m
      }
    `;

    const res = compileDsl(src);
    expect(res.ok, JSON.stringify(res.diagnostics)).toBe(true);
    if (!res.ok) return;

    // `facing east` -> site bearing 270 deg (so south/front facade faces East)
    expect(res.project.origin[2]).toBe(270);
    expect(res.basemap).toBe('plan');

    // Open passage cut cleanly between living and kitchen
    expect((res.project.virtualBoundaries ?? []).length).toBeGreaterThanOrEqual(1);

    const desc = describeProject(res.project);
    expect(desc.spaceCount).toBe(5);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);

    // Zero standard AND zero residential habitability lint warnings!
    expect(lintProject(res.project)).toEqual([]);
    expect(lintProject(res.project, { profile: 'residential' })).toEqual([]);
  });

  it('supports reusable templates, parameters, and if/else conditionals across floors', () => {
    const src = `
      template studio_wing(prefix, count, bay, y, add_window) {
        for i in 1..count {
          room "{prefix}_{i}" "Studio {i}" at ((i - 1) * bay, y) size bay x 5m
          door between "{prefix}_{i}" and corr width 0.9m swing into "{prefix}_{i}"
          if add_window == 1 {
            window on "{prefix}_{i}".north at 50% width 2.0m
          }
        }
      }

      floor f1 "Level 1" elevation 0m height 3.2m {
        room corr "Corridor" at (0, 0) size 12m x 3m
        door entry on corr.west at 50% width 1.2m
        use studio_wing("l1", 3, 4m, 3m, 1)
      }
    `;

    const res = compileDsl(src);
    expect(res.ok, JSON.stringify(res.diagnostics)).toBe(true);
    if (!res.ok) return;

    const desc = describeProject(res.project);
    expect(desc.spaceCount).toBe(4);
    expect(desc.floors[0].windowCount).toBe(3);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);
    expect(lintProject(res.project)).toEqual([]);
  });

  it('flags W_DOOR_SWING_BLOCKED, W_FIXTURE_OUTSIDE_ROOM, and W_HABITABLE_NO_WINDOW in residential profile', () => {
    const src = `
      floor g "Ground" elevation 0m height 3.0m {
        room hall "Hall" at (0, 0) size 5m x 4m
        room bed "Dark Bedroom" right-of hall size 4m x 4m
        door entry on hall.west at 50% width 0.95m swing in
        door d_bed "Bedroom Door" between hall and bed width 0.9m swing into hall

        # Obstacle jammed right inside d_bed's swing arc in hall
        fixture cabinet "Blocking Cabinet" at (4.65, 2.0) size 0.6m x 1.2m
        # Stray fixture sitting outside the building
        fixture sofa "Stray Sofa" at (20, 20) size 2m x 0.9m
      }
    `;
    const res = compileDsl(src);
    expect(res.ok, JSON.stringify(res.diagnostics)).toBe(true);
    if (!res.ok) return;

    const stdCodes = lintProject(res.project).map(w => w.code);
    expect(stdCodes).toContain('W_DOOR_SWING_BLOCKED');
    expect(stdCodes).toContain('W_FIXTURE_OUTSIDE_ROOM');
    expect(stdCodes).not.toContain('W_HABITABLE_NO_WINDOW');

    const resCodes = lintProject(res.project, { profile: 'residential' }).map(w => w.code);
    expect(resCodes).toContain('W_HABITABLE_NO_WINDOW');
  });

  it('evaluates declarative expect intent assertions (passing and failing with line numbers)', () => {
    const passingSrc = `
      floor ground "Ground" elevation 0m height 3.0m {
        room living "Living Room" at (0, 0) size 6m x 5m
        room kitchen "Kitchen" right-of living size 4m x 5m
        door entry on living.south at 50% width 1.0m swing in
        opening between living and kitchen width 2.8m
        window on living.south at 20% width 1.6m
        window on kitchen.south at 50% width 1.6m
      }

      expect living.area >= 25m2
      expect living.width >= 5.5m
      expect living.depth >= 4.5m
      expect total.area >= 40m2
      expect connected living and kitchen
      expect all-reachable
      expect lint-clean profile residential
    `;
    const okRes = compileDsl(passingSrc);
    expect(okRes.ok, JSON.stringify(okRes.diagnostics)).toBe(true);

    const failingSrc = `
      floor ground "Ground" elevation 0m height 3.0m {
        room living "Living Room" at (0, 0) size 4m x 3m
        room vault "Vault" right-of living size 3m x 3m
        door entry on living.south at 50% width 1.0m
      }

      expect living.area >= 25m2
      expect connected living and vault
      expect all-reachable
      expect lint-clean
    `;
    const failRes = compileDsl(failingSrc);
    expect(failRes.ok).toBe(false);
    const failed = failRes.diagnostics.filter(d => d.code === 'E_EXPECT_FAILED');
    expect(failed.length).toBe(4);
    expect(failed.every(d => d.line > 1)).toBe(true);
  });

  it('tessellates curved arc walls, encloses curved rooms, exports SVG/PDF, and rejects fence arcs', () => {
    const curvedSrc = `
      project "Curved Pavilion" {
        basemap plan
      }

      floor ground "Ground" elevation 0m height 3.4m {
        wall shell (0, 0) (6, 0) arc (6, 6) radius 3m ccw segments 10 (0, 6) close
        room pavilion "Pavilion" enclose (3, 3) material terrazzo
        door entry on shell at 3m width 1.2m
        window view on shell at 10.5m width 0.75m
      }

      expect pavilion.area >= 42m2
      expect all-reachable
      expect lint-clean
    `;
    const res = compileDsl(curvedSrc);
    expect(res.ok, JSON.stringify(res.diagnostics)).toBe(true);
    if (!res.ok) return;

    // 3 straight sides + 10 arc segments = 13 barriers
    expect(res.project.barriers.length).toBeGreaterThanOrEqual(13);
    const svg = exportArchitecturalSvg(res.project);
    expect(svg).toContain('Pavilion');
    const pdf = exportArchitecturalPdf(res.project);
    expect(pdf.length).toBeGreaterThan(1000);

    // Fences do not support arcs
    const badFence = compileDsl(`
      site {
        fence f1 (0, 0) arc (6, 0) radius 3m
      }
    `);
    expect(badFence.ok).toBe(false);
    expect(badFence.diagnostics.some(d => d.code === 'E_UNSUPPORTED_ARC')).toBe(true);
  });

  it('supports floor inheritance via extends with child room overrides and cross-floor connectivity', () => {
    const src = `
      floor ground "Ground Floor" elevation 0m height 3.2m {
        room core "Stair Core" at (0, 0) size 4.5m x 5.5m material terrazzo
        room west "West Lounge" left-of core size 5m x 5.5m material oak
        door entry on core.south at 50% width 1.1m swing in
        door between core and west width 0.9m swing into west
        stair main_stair "Main Stair" in core against north at 50% size 2.2m x 2.6m model switchback serves [ground, upper]
      }

      floor upper "Upper Floor" extends ground height 3.0m {
        room west "West Studio" left-of core size 5m x 5.5m material carpet
        room east "East Office" right-of core size 5m x 5.5m material oak
        door between core and east width 0.9m swing into east
      }

      expect ground.west.area >= 16m2
      expect upper.east.area >= 16m2
      expect connected ground.west and upper.east
      expect all-reachable
      expect lint-clean
    `;

    const res = compileDsl(src);
    expect(res.ok, JSON.stringify(res.diagnostics)).toBe(true);
    if (!res.ok) return;

    const desc = describeProject(res.project);
    expect(desc.floorCount).toBe(2);
    expect(desc.floors[0].spaceCount).toBe(2);
    expect(desc.floors[1].spaceCount).toBe(3);
    // Multi-floor stair was NOT duplicated on upper floor
    expect(desc.vertical.length).toBe(1);
    // Child room override replaced the room name on upper floor
    const upperWest = desc.floors[1].spaces.find(s => s.id === 'r:upper:west');
    expect(upperWest?.name).toBe('West Studio');
  });
});
