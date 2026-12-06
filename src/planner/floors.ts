import type { Floor, ProjectDocument } from '../model/types';

export function floorCode(project: ProjectDocument, f: Floor) {
  if (f.code) return f.code;
  return f.mezzanine
    ? 'M'
    : f.elevation < 0
      ? 'B' +
        project.floors.filter(
          x => x.buildingId === f.buildingId && !x.mezzanine && x.elevation < 0 && x.elevation >= f.elevation,
        ).length
      : String(
          project.floors.filter(
            x => x.buildingId === f.buildingId && !x.mezzanine && x.elevation >= 0 && x.elevation < f.elevation,
          ).length,
        ).padStart(2, '0');
}

export function floorBand(project: ProjectDocument, floorId: string | null) {
  const floor = project.floors.find(f => f.id === floorId);
  return project.floors
    .filter(f => f.buildingId === (floor?.buildingId ?? project.buildings[0]?.id))
    .sort((a, b) => a.elevation - b.elevation);
}

/** Step along the vertical ladder `[lowestFloor, ..., topFloor, OUT (null)]`.
 *  Going up past the top floor enters Outdoor site (`null`, closing roofs); going down from
 *  Outdoor site steps back into the top floor. Returns `undefined` when already at an end. */
export function stepFloorId(
  band: readonly Floor[],
  floorId: string | null,
  direction: 1 | -1,
): string | null | undefined {
  if (!band.length) return undefined;
  const index = band.findIndex(f => f.id === floorId);
  if (index < 0) return direction === -1 ? band[band.length - 1].id : undefined;
  if (direction === 1) return index === band.length - 1 ? null : band[index + 1].id;
  return index > 0 ? band[index - 1].id : undefined;
}
