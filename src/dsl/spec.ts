import { EXTERIOR_PRESETS } from '../model/materials';
import { AMBIENCE_PRESETS, OBJECT_KINDS } from '../model/types';
import { DSL_TEMPLATES } from './decompile';

export type DslSpecTopic =
  | 'overview'
  | 'rooms'
  | 'walls'
  | 'openings'
  | 'fixtures'
  | 'roofs'
  | 'structure'
  | 'expect'
  | 'enums'
  | 'templates'
  | 'all';

export const DSL_SPEC_TOPICS: readonly DslSpecTopic[] = [
  'overview',
  'rooms',
  'walls',
  'openings',
  'fixtures',
  'roofs',
  'structure',
  'expect',
  'enums',
  'templates',
  'all',
];

const specEnums = () => ({
  units: ['m (default)', 'cm', 'mm', 'm2', '%', 'deg'],
  facing: ['south (0°)', 'west (90°)', 'north (180°)', 'east (270°)'],
  exteriorPresets: Object.keys(EXTERIOR_PRESETS),
  materials: [
    'brick',
    'stone',
    'plaster',
    'timber',
    'oak',
    'tile',
    'terrazzo',
    'grass',
    'paving',
    'carpet',
    'wallpaper',
  ],
  fixtureModels: [
    'bed',
    'sofa',
    'dining',
    'cabinet',
    'counter',
    'toilet',
    'basin',
    'shower',
    'sauna',
    'tree',
    'shrub',
    'lamp',
    'car',
    'chimney',
    'vent',
    'post',
  ],
  stairModels: ['straight', 'switchback', 'dogleg', 'spiral', 'escalator'],
  doorTypes: ['hinged', 'sliding', 'double'],
  doorSides: ['front', 'back', 'left', 'right'],
  ambiencePresets: [...AMBIENCE_PRESETS],
  objectKinds: [...OBJECT_KINDS],
  poiSymbols: [
    'personnel',
    'service',
    'driveway',
    'parking',
    'assembly',
    'info',
    'aed',
    'extinguisher',
    'firstaid',
    'exit',
    'firealarm',
  ],
  lintCodes: [
    'W_NARROW_DOOR',
    'W_EMPTY_FLOOR',
    'W_ZERO_OPENINGS_ROOM',
    'W_UNREACHABLE_SPACE',
    'W_DISCONNECTED_FLOOR',
    'W_NO_ENTRANCE',
    'W_ORPHAN_ELEVATOR',
    'W_STEEP_STAIR',
    'W_DOOR_SWING_BLOCKED',
    'W_FIXTURE_OUTSIDE_ROOM',
    'W_HABITABLE_NO_WINDOW (profile: residential)',
  ],
});

const specSections = () => ({
  overview: {
    coordinates: 'Right-handed ENU metres (+x East, +y North, +z Up).',
    orientation:
      'origin (lng, lat, bearing) or bearing <deg> rotates the site CLOCKWISE from True North (+y points toward compass heading). Shorthand: facing south|west|north|east inside project { ... }.',
    codeFirst:
      'compileDsl embeds the source inside ProjectDocument.dsl so saved/exported projects remain editable as code.',
    topics: [...DSL_SPEC_TOPICS],
    workflow: [
      'Call describe_dsl with a specific topic (rooms, walls, openings, fixtures, roofs, structure, expect, enums, templates) to inspect exact clauses.',
      'Prefer declarative clauses (grid, relative/span/polygon rooms, door/opening between rooms, room-anchored fixtures, roof cones/sections, expect checks) over manual coordinate math.',
      'Compile with execute_dsl to get atomic validation, net room areas, reachability, and lint warnings.',
    ],
  },
  rooms: {
    primitives: [
      {
        name: 'grid room',
        syntax: 'room <id> ["Name"] grid (x0..x1, y0..y1) [material <mat>] [thickness <len>] [ceiling <len>]',
        notes: 'Places a room on structural grid axes declared via `grid x [...] y [...]`.',
      },
      {
        name: 'coordinate room',
        syntax:
          'room <id> ["Name"] at (x, y) size W x D [material <mat>] [thickness <len>] [open [north, east]] [independent]',
      },
      {
        name: 'relative room',
        syntax:
          'room <id> ["Name"] (right-of|left-of|above|below|east-of|west-of|north-of|south-of) <ref> [align start|center|end] [gap <len>] size W x D [separated-by wall|boundary]',
      },
      {
        name: 'span room',
        syntax:
          'room <id> ["Name"] (above|below|right-of|left-of) [roomA, roomB, ...] (depth|width) <len> [gap <len>] [separated-by wall|boundary]',
        notes: 'Automatically spans the combined bounding box of multiple reference rooms.',
      },
      {
        name: 'polygon room (non-orthogonal)',
        syntax: 'room <id> ["Name"] polygon (x1,y1) (x2,y2) (x3,y3) ... [material <mat>] [thickness <len>]',
        notes: 'Supports octagons, pentagons, triangles, trapezoids, and angled wings.',
      },
      {
        name: 'enclosed room (for curved/explicit walls)',
        syntax: 'room <id> ["Name"] enclose (seedX, seedY) [material <mat>]',
        notes: 'Binds a space to the closed wall/arc/boundary loop containing (seedX, seedY).',
      },
      {
        name: 'hole & slope',
        syntax:
          'hole in <room> (at (x,y) size W x D | polygon ...)  |  slope on <room> from (x0,y0) <high> to (x1,y1) <low>',
      },
    ],
  },
  walls: {
    primitives: [
      {
        name: 'polyline wall',
        syntax:
          'wall [id] (x0,y0) (x1,y1) ... [close] [thickness <len>] [height <len>] [material <mat>] [color "#hex"]',
      },
      {
        name: 'curved arc wall',
        syntax: 'wall [id] (x0,y0) arc (x1,y1) radius <len> [cw|ccw] [major|minor] [segments <n>] ... [close]',
        notes:
          'Tessellates circular arcs in Y-up metres for round towers, apses, and curved facades. Use with `room ... enclose (cx, cy)`.',
      },
      {
        name: 'virtual boundary (unwalled opening)',
        syntax: 'boundary [id] (x0,y0) (x1,y1) ...',
        notes: 'Subtracts from collinear walls to create open passages without losing separate room boundaries.',
      },
      {
        name: 'fence',
        syntax: 'fence [id] (x0,y0) (x1,y1) ... [close] [thickness <len>] [height <len>]',
        notes: 'Straight segments only (arcs emit E_UNSUPPORTED_ARC).',
      },
    ],
  },
  openings: {
    primitives: [
      {
        name: 'relationship-first door',
        syntax:
          'door [id] ["Name"] between <roomA> and <roomB> [at <pct%|len>] [width <len>] [type hinged|sliding|double] [swing into <room>|in|out]',
        notes: 'Automatically locates the shared wall between roomA and roomB — no coordinate math required.',
      },
      {
        name: 'open passage between rooms',
        syntax: 'opening between <roomA> and <roomB> [at <pct%|len>] [width <len>]',
        notes: 'Cuts an unwalled VirtualBoundary passage across the shared wall.',
      },
      {
        name: 'room-side or named-wall door/window/gate',
        syntax:
          '(door|window|gate) [id] ["Name"] on (<room>.<side> | <wallId>) at <pct%|len> [width <len>] [height <len>] [sill <len>] [type ...] [swing ...]',
        notes: 'Use named walls for doors/windows on polygonal or curved arc shells.',
      },
    ],
  },
  fixtures: {
    primitives: [
      {
        name: 'room-anchored fixture',
        syntax:
          'fixture <model> [id] ["Name"] in <room> [against north|south|east|west] [at <pct%|center>] [margin <len>] [size W x D] [rotation <deg>]',
      },
      {
        name: 'coordinate fixture',
        syntax: 'fixture <model> [id] ["Name"] at (x, y) [size W x D] [rotation <deg>] [height <len>] [base <len>]',
      },
      {
        name: 'stair & elevator',
        syntax:
          '(stair|elevator) [id] ["Name"] (at (x,y) | in <room> ...) [size W x D] [rotation <deg>] [model <stairModel>] [doors [front,back]] serves [f1, f2, ...]',
        notes:
          'Place multi-floor shafts once on the lowest served floor; ensure the shaft stands inside drawn floor areas on every served floor.',
      },
      {
        name: 'generic object',
        syntax:
          'object <kind> [id] ["Name"] (at (x,y) | in <room> ...) [size W x D] [rotation <deg>] [range <len>] [fov <deg>] [kelvin <K>] [intensity <cd>]',
      },
    ],
  },
  roofs: {
    primitives: [
      {
        name: 'building roof block (top-level)',
        syntax: 'roof [on <buildingId>] [floor <floorId>] [color "#4a5360"] { cone ... | section ... }',
        notes: 'Rendered in 3D site view and stacked view; cut away cleanly when inspecting individual floors.',
      },
      {
        name: 'conical / round tower roof',
        syntax: 'cone at (cx, cy) radius <len> eave <elev> peak <elev> [segments 16]',
      },
      {
        name: 'pitched / hipped / pyramidal / gabled roof section',
        syntax:
          'section (polygon (x1,y1) ... | at (x,y) size W x D) (apex (ax,ay) | ridge (x0,y0) (x1,y1)) eave <elev> peak <elev>',
      },
    ],
  },
  structure: {
    primitives: [
      {
        name: 'project header & viewer defaults',
        syntax:
          'project "Name" { origin (lng, lat [, bearing]) | bearing <deg> | facing north|south|east|west | basemap plan|map | view 2d|3d|walk | lighting auto|day|evening | city-buildings on|off | cadastre on|off | labels on|off | floor-plan on|off | excavation on|off | coverage on|off | datum "..." | initial <floor|site> }',
      },
      { name: 'variables & grid', syntax: 'let bay = 4m  |  grid x [0, 5m, 10m] y [0, 4m, 8m]' },
      {
        name: 'building & floors',
        syntax:
          'building <id> ["Name"] [exterior <preset>]  |  floor <id> ["Name"] [extends <baseFloorId>] [building <id>] [elevation <len>] [height <len>] [code "1"] { ... }  |  site { ... }',
      },
      {
        name: 'macros & control flow',
        syntax:
          'template name(p1, p2) { ... }  |  use name(a, b)  |  for i in 1..4 { ... }  |  if a == b { ... } else { ... }',
      },
      {
        name: 'ontology',
        syntax:
          'zone <id> ["Name"] spaces [r1, r2] [purpose "..."]  |  portal <a> (<->|->) <b> [via <openingId>] [attests confirmed|assumed|none]',
      },
    ],
  },
  expect: {
    primitives: [
      { name: 'reachability', syntax: 'expect all-reachable  |  expect connected <roomA> and <roomB>' },
      { name: 'lint cleanliness', syntax: 'expect lint-clean [profile standard|residential]' },
      {
        name: 'metric bounds',
        syntax: 'expect (<room> | <floor>.<room> | total).(area|width|depth) (>=|<=|>|<|==|!=) <expr>',
      },
    ],
  },
});

/** Return structured, schema-backed documentation of Kerros DSL primitives, enums, and templates. */
export function describeDsl(topic: DslSpecTopic = 'overview'): Record<string, unknown> {
  if (topic === 'enums') return { topic, enums: specEnums() };
  if (topic === 'templates') {
    return {
      topic,
      templates: Object.entries(DSL_TEMPLATES).map(([id, t]) => ({ id, label: t.label, source: t.source })),
    };
  }
  const sections = specSections();
  if (topic === 'all') {
    return {
      topic,
      ...sections,
      enums: specEnums(),
      templateIds: Object.keys(DSL_TEMPLATES),
    };
  }
  const section = sections[topic] ?? sections.overview;
  return { topic, ...section };
}
