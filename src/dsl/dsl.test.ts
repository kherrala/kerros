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
});
