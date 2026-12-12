import { expect, it, vi } from 'vitest';
import type { Mesh } from 'three';
import { compileDsl } from '../dsl';
import { SceneLayer } from './SceneLayer';

it('refreshes edited shells, keeps unchanged buildings and releases removed geometry', () => {
  const result = compileDsl(`
    building west "West"
    building east "East"
    floor a "A" building west elevation 0m height 4m {
      room studio "Studio" at (-12,0) size 6m x 8m
    }
    floor b "B" building east elevation 0m height 3m {
      room hall "Hall" at (6,0) size 8m x 8m
    }
  `);
  if (!result.ok) throw new Error(JSON.stringify(result.diagnostics));
  const project = result.project;
  const [west, east] = project.objects.filter(o => o.kind === 'room');
  const layer = new SceneLayer();
  // Exercise actual geometry batching without the browser's texture canvases.
  const materials = layer['materials'];
  vi.spyOn(materials, 'get').mockImplementation((_, color) => materials.solid(color));
  const slab = (id: string) =>
    (layer['scene'].children.find(o => o.userData.spans?.some((span: { id: string }) => span.id === id)) as Mesh)
      .geometry;
  try {
    layer.update(project, null, false, null);
    const originalWest = slab(west.id);
    const originalEast = slab(east.id);
    const westDisposed = vi.fn(),
      eastDisposed = vi.fn();
    originalWest.addEventListener('dispose', westDisposed);
    originalEast.addEventListener('dispose', eastDisposed);
    const edited = structuredClone(project);
    // Same vertex count and material. A length-based signature would leave a stale slab.
    edited.objects.find(o => o.id === west.id)!.rings![0][1][0] += 0.25;
    layer.update(edited, null, false, null);
    expect(slab(west.id)).not.toBe(originalWest);
    expect(westDisposed).toHaveBeenCalledOnce();
    expect(slab(east.id)).toBe(originalEast);
    expect(eastDisposed).not.toHaveBeenCalled();
    layer.update({ ...edited, buildings: [], floors: [], objects: [], junctions: [], barriers: [] }, null, false, null);
    expect(eastDisposed).toHaveBeenCalledOnce();
  } finally {
    layer.onRemove();
  }
});
