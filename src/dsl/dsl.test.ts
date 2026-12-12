import { describe, expect, it } from 'vitest';
import { compileDsl, describeProject, DSL_TEMPLATES, lintProject, projectToDsl, validateProject } from '../schema';

describe('Kerros DSL compiler', () => {
  it('compiles a minimal floor plan with unit suffixes and shared walls', () => {
    const src = `
      floor ground "Ground" elevation 0 height 3.2m {
        room living "Living Room" at (0, 0) size 500cm x 4000mm material oak
        room kitchen "Kitchen" right-of living size 3m x 4m
        door main "Front Door" on living.south at 50% width 95cm swing in
        door pass "Kitchen Door" on living.east at 2m width 90cm swing out
        window win1 on kitchen.north at 50% width 1.6m sill 90cm
      }
    `;
    const res = compileDsl(src);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(() => validateProject(res.project)).not.toThrow();
    expect(res.project.floors).toHaveLength(1);
    const rooms = res.project.objects.filter(o => o.kind === 'room');
    expect(rooms).toHaveLength(2);
    expect(rooms.every(r => r.geometry?.mode === 'boundaries')).toBe(true);

    const desc = describeProject(res.project);
    expect(desc.spaceCount).toBe(2);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);
    expect(desc.portalCount).toBeGreaterThanOrEqual(1);

    const lint = lintProject(res.project);
    expect(lint).toEqual([]);
  });

  it('supports separated-by boundary for open-plan virtual boundaries and inferred portals', () => {
    const src = `
      floor loft elevation 0m height 3.4m {
        room main "Studio" at (0, 0) size 6m x 4m
        room nook "Kitchenette" right-of main size 3m x 4m separated-by boundary
        door entry on main.west at 50% width 0.95m
      }
    `;
    const res = compileDsl(src);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect((res.project.virtualBoundaries ?? []).length).toBeGreaterThanOrEqual(1);
    const desc = describeProject(res.project);
    expect(desc.floors[0].virtualBoundaryCount).toBeGreaterThanOrEqual(1);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);
    expect(lintProject(res.project)).toEqual([]);
  });

  it('expands let expressions and for loops with string interpolation', () => {
    const src = `
      let bay = 4m
      let depth = 5m
      floor f1 "Office Wing" elevation 0m height 3.2m {
        room corridor "Corridor" at (0, 0) size (bay * 3) x 2.5m
        door entry on corridor.west at 50% width 1.2m
        for i in 1..3 {
          room "office_{i}" "Office {i}" at ((i - 1) * bay, 2.5m) size bay x depth
          door "d_{i}" on "office_{i}".south at 50% width 0.9m swing in
        }
      }
    `;
    const res = compileDsl(src);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const rooms = res.project.objects.filter(o => o.kind === 'room');
    expect(rooms.map(r => r.name)).toEqual(['Corridor', 'Office 1', 'Office 2', 'Office 3']);
    const desc = describeProject(res.project);
    expect(desc.reachability.isolatedSpaceIds).toEqual([]);
    expect(lintProject(res.project)).toEqual([]);
  });

  it('expands a perimeter into the same walls and windows as explicit edges, including courtyard walls', () => {
    const build = (walls: string, windows: string) =>
      compileDsl(`
      floor f1 {
        room hall polygon (0,0) (12,0) (12,8) (3,8) (0,6) independent
        hole in hall at (4,2) size 3m x 3m
        ${walls}
        door entry on shell_e1 at 60% width 1.5m
        ${windows}
      }
    `);
    const style = 'thickness 0.4m height 3m material brick color "#956047"';
    const bays = 'bay 3m width 1.4m height 2m';
    const compact = build(`wall shell around hall ${style}`, `windows "Bays" on shell ${bays} min-edge 4m`);
    const explicit = build(
      [
        'shell_e0 (0,0) (12,0)',
        'shell_e1 (12,0) (12,8)',
        'shell_e2 (12,8) (3,8)',
        'shell_e3 (3,8) (0,6)',
        'shell_e4 (0,6) (0,0)',
        'shell_h0_0 (4,2) (7,2)',
        'shell_h0_1 (7,2) (7,5)',
        'shell_h0_2 (7,5) (4,5)',
        'shell_h0_3 (4,5) (4,2)',
      ]
        .map(edge => `wall ${edge} ${style}`)
        .join('\n'),
      [0, 1, 2, 4].map(i => `windows "Bays" on shell_e${i} ${bays}`).join('\n'),
    );
    if (!compact.ok || !explicit.ok) throw Error(JSON.stringify([compact.diagnostics, explicit.diagnostics]));
    expect(compact.symbols).toEqual(explicit.symbols);
    expect(compact.project.junctions).toEqual(explicit.project.junctions);
    expect(compact.project.barriers).toEqual(explicit.project.barriers);
    expect(compact.project.objects).toEqual(explicit.project.objects);
  });

  it('carries floor and point loop variables through templates and restores outer bindings', () => {
    const res = compileDsl(`
      let x = 10
      template lamps(id) {
        for i, x, y in (1, 2) (x - 3, 5) {
          object light "{id}_lamp_{i}" "Lamp {i}" at (x, y) mount level + 1m
        }
      }
      for level in 2..4 {
        floor "f{level}" "Level {level}" elevation (level - 1) * 4m height 4m code "{level}" {
          room "hall_{level}" at (0,0) size x x 8m ceiling level independent
          use lamps("f{level}")
        }
      }
    `);
    if (!res.ok) throw Error(JSON.stringify(res.diagnostics));
    expect(res.project.floors.map(f => [f.id, f.name, f.elevation, f.code])).toEqual(
      [2, 3, 4].map(n => [`f:f${n}`, `Level ${n}`, (n - 1) * 4, String(n)]),
    );
    for (const n of [2, 3, 4]) {
      const objects = res.project.objects.filter(o => o.floorId === `f:f${n}`);
      expect(objects[0]).toMatchObject({ width: 10, ceilingHeight: n });
      expect(objects[1].light?.mountHeight).toBe(n + 1);
      expect(objects.slice(1).map(o => [o.id, o.position])).toEqual([
        [`o:f${n}:f${n}_lamp_0`, [1, 2]],
        [`o:f${n}:f${n}_lamp_1`, [7, 5]],
      ]);
    }
  });

  it('rejects invalid perimeter hosts and ambiguous point variables', () => {
    for (const [statement, code] of [
      ['wall shell around missing', 'E_PERIMETER_ROOM'],
      ['wall shell around hall (0,0) (1,1)', 'E_POLYLINE'],
      ['for i, i, y in (0,0) {}', 'E_SYNTAX'],
      ['door entry on shell min-edge 4m', 'E_SYNTAX'],
    ]) {
      const result = compileDsl(`floor f {\n${statement}\n}`);
      expect(result.ok).toBe(false);
      expect(result.diagnostics.some(d => d.code === code)).toBe(true);
    }
  });

  it('produces deterministic entity IDs across repeated compilations', () => {
    const src = DSL_TEMPLATES.apartment.source;
    const a = compileDsl(src, { projectId: 'fixed-id' });
    const b = compileDsl(src, { projectId: 'fixed-id' });
    expect(a.ok && b.ok).toBe(true);
    if (!a.ok || !b.ok) return;

    expect(a.project.id).toBe('fixed-id');
    expect(b.project.id).toBe('fixed-id');
    expect(a.project.floors.map(f => f.id)).toEqual(b.project.floors.map(f => f.id));
    expect(a.project.objects.map(o => o.id)).toEqual(b.project.objects.map(o => o.id));
  });

  it('compiles all built-in templates cleanly with zero lint warnings', () => {
    for (const [key, tpl] of Object.entries(DSL_TEMPLATES)) {
      const res = compileDsl(tpl.source);
      expect(res.ok, `Template '${key}' failed: ${JSON.stringify(res.diagnostics)}`).toBe(true);
      if (!res.ok) continue;
      expect(() => validateProject(res.project)).not.toThrow();
      const warnings = lintProject(res.project);
      expect(warnings, `Template '${key}' had lint warnings: ${JSON.stringify(warnings)}`).toEqual([]);
    }
  });

  it('supports polygonal rooms, holes, slopes, zones, and explicit portals', () => {
    const src = `
      project "Civic Pavilion" {
        origin (24.94, 60.17, 15)
        initial ground
      }
      building main "Pavilion" exterior brick
      floor ground "Ground" elevation 0m height 4.0m {
        room atrium "Atrium" polygon (0, 0) (10, 0) (10, 8) (6, 8) (6, 5) (0, 5)
        hole in atrium at (2, 1.5) size 2m x 2m
        room ramp "Access Ramp" at (10, 0) size 6m x 3m separated-by boundary
        slope on ramp from (10, 1.5) 0m to (16, 1.5) -1.2m
        door main_in "Entrance" on atrium.south at 3m width 1.6m type double
        object camera cam1 "Entry Cam" at (1, 4) rotation -30 range 12m fov 80
      }
      zone entry_zone "Entry" spaces [atrium, ramp] purpose "public"
      portal atrium -> ramp attests confirmed
    `;
    const res = compileDsl(src);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const atrium = res.project.objects.find(o => o.name === 'Atrium');
    expect(atrium?.rings?.length).toBe(2); // outer + 1 courtyard hole
    const ramp = res.project.objects.find(o => o.name === 'Access Ramp');
    expect(ramp?.slope?.high).toBe(0);
    expect(ramp?.slope?.low).toBe(-1.2);
    expect(res.project.zones).toHaveLength(1);
    expect(res.project.origin).toEqual([24.94, 60.17, 15]);
  });

  it('flags unreachable rooms, narrow doors, and missing entrances in lintProject', () => {
    const src = `
      floor ground "Ground" elevation 0m height 3m {
        room a "Room A" at (0, 0) size 4m x 4m
        room b "Room B" right-of a size 4m x 4m
        room vault "Sealed Vault" right-of b size 3m x 4m
        door narrow on a.east at 50% width 0.65m
      }
    `;
    const res = compileDsl(src);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const codes = lintProject(res.project).map(w => w.code);
    expect(codes).toContain('W_NARROW_DOOR');
    expect(codes).toContain('W_ZERO_OPENINGS_ROOM');
    expect(codes).toContain('W_NO_ENTRANCE');
  });

  it('reports line-numbered diagnostics on syntax and semantic errors', () => {
    const bad = `
      floor ground {
        room a right-of missing_room size 4m x 4m
      }
    `;
    const res = compileDsl(bad);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.diagnostics[0].code).toBe('E_UNKNOWN_ROOM');
    expect(res.diagnostics[0].line).toBe(3);
  });

  it('decompiles a ProjectDocument back to valid, re-compilable DSL', () => {
    const first = compileDsl(DSL_TEMPLATES.studio.source);
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const dsl = projectToDsl(first.project);
    expect(dsl).toContain('project "Open Loft"');
    expect(dsl).toContain('floor loft');

    const second = compileDsl(dsl);
    expect(second.ok, `Recompile failed:\n${dsl}\n${JSON.stringify(second.diagnostics)}`).toBe(true);
    if (!second.ok) return;

    expect(describeProject(second.project).spaceCount).toBe(describeProject(first.project).spaceCount);
    expect(describeProject(second.project).totalAreaM2).toBeCloseTo(describeProject(first.project).totalAreaM2, 0);
  });

  it('deduplicates repeated multi-floor shells, bay windows, and interior grids when decompiling', () => {
    const floors = Array.from(
      { length: 6 },
      (_, idx) => `
      floor f${idx + 1} "Level ${idx + 1}" building tower elevation ${idx * 3.5}m height 3.5m {
        use tower_shell("f${idx + 1}", 3.35m)
        room r${idx + 1} "Floor ${idx + 1}" polygon (0, 0) (30, 0) (30, 20) (15, 22) (0, 20) material oak independent
        windows "Facade bay" on "f${idx + 1}_e0" bay 3.8m width 1.8m height 2.0m
        windows "Facade bay" on "f${idx + 1}_e2" bay 3.8m width 1.8m height 2.0m
        fixture column c${idx + 1}_1 "Structural Column" at (8, 8) size 0.5m x 0.5m height 3.35m color "#dad5cb"
        fixture column c${idx + 1}_2 "Structural Column" at (22, 8) size 0.5m x 0.5m height 3.35m color "#dad5cb"
        object light l${idx + 1}_1 "Ceiling Luminaire" at (15, 10) kelvin 3400 intensity 48 range 16m mount 3.1m
      }`,
    ).join('\n');
    const src = `
      project "Tower" { origin (24.94, 60.17) }
      building tower "Tower" exterior plaster
      template tower_shell(id, h) {
        wall "{id}_e0" (0, 0) (30, 0) thickness 0.4m height h material plaster color "#e0d8c8"
        wall "{id}_e1" (30, 0) (30, 20) thickness 0.4m height h material plaster color "#e0d8c8"
        wall "{id}_e2" (30, 20) (0, 20) thickness 0.4m height h material plaster color "#e0d8c8"
        wall "{id}_e3" (0, 20) (0, 0) thickness 0.4m height h material plaster color "#e0d8c8"
      }
      ${floors}
      roof on tower floor f6 color "#6a747c" {
        section polygon (0, 0) (30, 0) (30, 20) (0, 20) ridge (4, 10) (26, 10) eave 21m peak 24.5m material zinc color "#6a747c"
      }
    `;
    const first = compileDsl(src);
    expect(first.ok, first.diagnostics.map(d => d.message).join('\n')).toBe(true);
    if (!first.ok) return;

    const dsl = projectToDsl(first.project);
    // Bay windows collapsed (not exploded into 80+ individual `window` lines)
    expect(dsl).toContain('windows "Facade bay"');
    expect(dsl.match(/^\s+window\b/gm) ?? []).toHaveLength(0);
    // Repeated walls, floorplate, windows, and interior columns/lights hoisted into templates
    expect(dsl).toContain('template tower_shell(');
    expect(dsl).toContain('template tower_floorplate(');
    expect(dsl).toContain('template tower_windows(');
    expect(dsl).toContain('template tower_interior(');
    // Roof preserved
    expect(dsl).toContain('roof on tower');

    const second = compileDsl(dsl);
    expect(second.ok, second.diagnostics.map(d => d.message).join('\n')).toBe(true);
    if (!second.ok) return;
    expect(second.project.objects.filter(o => o.kind === 'window')).toHaveLength(
      first.project.objects.filter(o => o.kind === 'window').length,
    );
    expect(second.project.buildings[0].roof?.sections).toHaveLength(1);
  });
});
