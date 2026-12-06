import { describe, expect, it } from 'vitest';
import type { Floor } from '../model/types';
import { stepFloorId } from './floors';

const floors: Floor[] = [
  { id: 'f0', buildingId: 'b1', name: 'Ground', elevation: 0, height: 3 },
  { id: 'f1', buildingId: 'b1', name: 'First', elevation: 3, height: 3 },
  { id: 'f2', buildingId: 'b1', name: 'Top', elevation: 6, height: 3 },
];

describe('stepFloorId', () => {
  it('steps up into Outdoor site (null) above the top floor and stops there', () => {
    expect(stepFloorId(floors, 'f0', 1)).toBe('f1');
    expect(stepFloorId(floors, 'f1', 1)).toBe('f2');
    expect(stepFloorId(floors, 'f2', 1)).toBeNull();
    expect(stepFloorId(floors, null, 1)).toBeUndefined();
  });

  it('steps down from Outdoor site (null) into the top floor and stops at the lowest floor', () => {
    expect(stepFloorId(floors, null, -1)).toBe('f2');
    expect(stepFloorId(floors, 'f2', -1)).toBe('f1');
    expect(stepFloorId(floors, 'f1', -1)).toBe('f0');
    expect(stepFloorId(floors, 'f0', -1)).toBeUndefined();
  });
});
