# DSL & drawing export API

All Floorplan DSL, semantic analysis, and architectural drawing export functions are pure, framework-free TypeScript exported from `@kerros/schema` (and re-exported by `@kerros/viewer` and `@kerros/editor`).

```ts
import {
  compileDsl,
  projectToDsl,
  describeDsl,
  describeProject,
  lintProject,
  exportArchitecturalSvg,
  exportArchitecturalPdf,
  exportArchitecturalDxf,
  DSL_TEMPLATES,
  DSL_SPEC_TOPICS,
} from '@kerros/schema';
```

## Compiling & decompiling

### `compileDsl(source, options?)`

Tokenizes, parses, expands templates/loops/conditionals, constructs shared-junction geometry, embeds `project.dsl`, and evaluates all `expect` assertions atomically.

```ts
const result = compileDsl(source, {
  projectId: 'my-building',
  defaultOrigin: [24.942, 60.168, 0],
  defaultDatum: 'Ground floor = 0 m',
});

if (!result.ok) {
  for (const d of result.diagnostics) {
    console.error(`L${d.line}:${d.column} [${d.code}] ${d.message}`);
  }
} else {
  const { project, symbols, basemap } = result;
}
```

Returns `DslCompileResult`:
- `ok: boolean` — `true` when zero error diagnostics occur and the resulting document passes `validateProject`.
- `project?: ProjectDocument` — Validated document with `dsl: { source, authoring: 'code' }` and `viewDefaults`.
- `diagnostics: DslDiagnostic[]` — Line/column errors and warnings (`severity`, `code`, `message`, `line`, `column`).
- `symbols: DslSymbolMap` — Mapping from DSL identifiers (`floors`, `rooms`, `walls`, `objects`, `zones`) to generated UUIDs.
- `basemap?: 'plan' | 'host'` — Resolved basemap preference from `project { basemap ... }`.

### `projectToDsl(project, options?)`

Decompiles any `ProjectDocument` (including visually drawn or AI-imported plans) into formatted Kerros Floorplan DSL source.

### `describeDsl(topic?)`

Returns schema-backed structured documentation of DSL primitives, clauses, valid enums, and built-in starter templates. Used by both MCP (`kerros-mcp`) and the AI import backend.

Topics (`DSL_SPEC_TOPICS`): `'overview' | 'rooms' | 'walls' | 'openings' | 'fixtures' | 'roofs' | 'structure' | 'expect' | 'enums' | 'templates' | 'all'`.

## Semantic analysis & linting

### `describeProject(project)`

Computes a structured architectural summary: floor counts, net room areas (`m²`), bounding dimensions, vertical shafts (`stairs` / `elevator`), portal connectivity, and `reachability.isolatedSpaceIds`.

### `lintProject(project, options?)`

Runs architectural and topological checks (`options.profile`: `'standard' | 'residential'`):

| Code | Meaning |
| --- | --- |
| `W_NARROW_DOOR` | Door clear opening narrower than recommended minimum |
| `W_EMPTY_FLOOR` | Floor contains no drawn spaces |
| `W_ZERO_OPENINGS_ROOM` | Enclosed room has no door, opening, or portal |
| `W_UNREACHABLE_SPACE` | Space is disconnected from the main circulation graph |
| `W_DISCONNECTED_FLOOR` | Floor has no vertical connection to other levels |
| `W_NO_ENTRANCE` | Building has no exterior or site entrance |
| `W_ORPHAN_ELEVATOR` | Elevator serves fewer than two floors |
| `W_STEEP_STAIR` | Stair run is too steep for the floor-to-floor rise |
| `W_DOOR_SWING_BLOCKED` | Door leaf swing arc collides with a fixture or wall |
| `W_FIXTURE_OUTSIDE_ROOM` | Interior fixture sits outside any room polygon |
| `W_HABITABLE_NO_WINDOW` | Habitable room lacks natural daylight (`profile: 'residential'`) |

## Vector architectural drawing exports

All three exporters run in both browsers and Node.js with zero external rendering dependencies. SVG and PDF exporters compute exact mitered wall joins (`wallFootprints` + `wallSpan`) unioned via `polygon-clipping` so curved walls and oblique junctions render as seamless architectural poché with rounded joins.

### `exportArchitecturalPdf(project, options?)`

Generates a multi-page vector PDF (`Uint8Array`) with ISO paper frames (`A4`, `A3`, `A2` landscape), automatic metric scales (`1:20` to `1:1000`), mitered unioned wall poché, window glazing, door swing arcs, circular spiral stairs, botanical tree symbols, exterior dimension chains, north arrow, and title block.

```ts
const pdfBytes = exportArchitecturalPdf(project, {
  allFloors: true,
  paperSize: 'A3',
  dimensionUnits: 'm',
});
```

### `exportArchitecturalSvg(project, options?)`

Generates a standalone dimensioned architectural SVG string (`floorId`, `allFloors`, `width`, `dimensionUnits`, `showGrid`, `showDimensions`, `showTitleBlock`).

### `exportArchitecturalDxf(project, options?)`

Generates an AutoCAD R12 DXF string with separated architectural layers for walls, openings, room boundaries, labels, fixtures, and dimensions.

## Built-in enums

| Category | Values |
| --- | --- |
| **Materials** | `brick`, `stone`, `plaster`, `timber`, `oak`, `tile`, `terrazzo`, `grass`, `paving`, `carpet`, `wallpaper` |
| **Exterior presets** | `limestone`, `brick`, `darkBrick`, `plaster`, `timber` |
| **Fixture models** | `bed`, `sofa`, `dining`, `cabinet`, `counter`, `toilet`, `basin`, `shower`, `sauna`, `tree`, `shrub`, `lamp`, `car`, `chimney`, `vent`, `post` |
| **Stair models** | `straight`, `switchback`, `dogleg`, `spiral`, `escalator` |
| **Door types** | `hinged`, `sliding`, `double` |
| **Ambience presets** | `none`, `hum`, `pool`, `office`, `retail`, `atrium`, `courtyard`, `garage`, `corridor`, `mechanical` |
