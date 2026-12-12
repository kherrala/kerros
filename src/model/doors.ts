import type { Point, ProjectDocument, SiteObject } from './types';
import { add, barrierEnds, objectPosition, objectRotation, rotate } from './geometry';

/** One hinge and signed rotation for plan symbols, drag previews and the animated 3D leaf. */
export function doorGeometry(project: ProjectDocument, door: SiteObject) {
  const position = objectPosition(project, door),
    rotation = objectRotation(project, door);
  const hand = door.doorHinge === 'right' ? -1 : 1;
  const swing = (door.doorSwing ?? 1) * hand;
  const hinge = add(position, rotate([(-hand * door.width) / 2, 0], rotation));
  const tip = (degrees: number) => add(hinge, rotate([hand * door.width, 0], rotation + swing * degrees));
  return { hinge, swing, tip, arc: Array.from({ length: 16 }, (_, i) => tip(i * 6)) };
}

/** A small dead zone retains the original side during an ordinary along-wall drag. */
export function draggedDoorSwing(project: ProjectDocument, door: SiteObject, pointer: Point): 1 | -1 {
  const barrier = project.barriers.find(b => b.id === door.barrierId);
  if (!barrier) return door.doorSwing ?? 1;
  const [a, b] = barrierEnds(project, barrier);
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const side = ((b[0] - a[0]) * (pointer[1] - a[1]) - (b[1] - a[1]) * (pointer[0] - a[0])) / length;
  return Math.abs(side) <= Math.max(0.08, barrier.thickness / 2) ? (door.doorSwing ?? 1) : side > 0 ? 1 : -1;
}

/** All moving leaves, shared by the plan and 3D renderer. Double and storefront doors meet in the centre. */
export function doorLeaves(project: ProjectDocument, door: SiteObject) {
  if (
    door.doorType === 'sliding' ||
    door.doorType === 'revolving' ||
    door.doorType === 'arch' ||
    door.doorType === 'vestibule'
  )
    return [];
  if (door.doorType !== 'double' && door.doorType !== 'storefront') return [doorGeometry(project, door)];
  const position = objectPosition(project, door),
    rotation = objectRotation(project, door);
  const leafSpan = door.doorType === 'storefront' ? Math.min(door.width / 2, 1.35) : door.width / 2;
  return (['left', 'right'] as const).map((doorHinge, i) =>
    doorGeometry(project, {
      ...door,
      barrierId: undefined,
      position: add(position, rotate([((i ? 1 : -1) * leafSpan) / 2, 0], rotation)),
      rotation,
      width: leafSpan,
      doorHinge,
    }),
  );
}

/** Architectural symbol (or a feed's current state), including rails, revolving drums, arches and vestibules. */
export function doorSymbol(project: ProjectDocument, door: SiteObject, open?: boolean): Point[][] {
  const position = objectPosition(project, door),
    rotation = objectRotation(project, door);
  const thickness = project.barriers.find(b => b.id === door.barrierId)?.thickness ?? 0.2;
  const side = door.doorSwing ?? 1;
  const at = (x: number, y: number) => add(position, rotate([x, y], rotation));

  if (door.doorType === 'revolving') {
    const r = Math.max(0.85, Math.min(door.width * 0.45, 1.45));
    const circle = Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return at(Math.cos(a) * r, Math.sin(a) * r);
    });
    const spin = open ? Math.PI / 6 : Math.PI / 4;
    const arm = (ang: number): Point[] => [
      at(Math.cos(ang) * -r * 0.92, Math.sin(ang) * -r * 0.92),
      at(Math.cos(ang) * r * 0.92, Math.sin(ang) * r * 0.92),
    ];
    return [circle, arm(spin), arm(spin + Math.PI / 2)];
  }
  if (door.doorType === 'arch') {
    const half = door.width / 2;
    const yOff = thickness / 2;
    return [
      [at(-half, -yOff), at(half, -yOff)],
      [at(-half, yOff), at(half, yOff)],
    ];
  }
  if (door.doorType === 'vestibule') {
    const half = door.width / 2;
    const depth = Math.max(1.2, Math.min(2.2, door.width * 0.28));
    const inner = -side * (thickness / 2 + depth);
    const outer = side * (thickness / 2);
    const gap = open ? half * 0.45 : 0.04;
    return [
      [at(-half, outer), at(-half, inner), at(half, inner), at(half, outer)],
      [at(-half + 0.15, inner), at(-gap, inner)],
      [at(gap, inner), at(half - 0.15, inner)],
    ];
  }
  if (door.doorType !== 'sliding')
    return doorLeaves(project, door).flatMap(leaf => [
      leaf.arc,
      [leaf.hinge, leaf.tip(open === undefined ? 90 : open ? 72 : 5)],
    ]);
  const travel = door.doorHinge === 'right' ? 1 : -1;
  const y = side * (thickness / 2 + 0.08),
    offset = open ? travel * door.width : 0;
  const head = travel * door.width * 0.7,
    tail = -travel * door.width * 0.15,
    arrowY = y + side * 0.2;
  return [
    [at(-door.width / 2 + offset, y), at(door.width / 2 + offset, y)],
    [at(tail, arrowY), at(head, arrowY)],
    [at(head - travel * 0.12, arrowY - 0.09), at(head, arrowY), at(head - travel * 0.12, arrowY + 0.09)],
  ];
}
