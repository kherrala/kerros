# Floorplan DSL

Kerros includes a declarative, human-readable **Floorplan DSL** for authoring multi-storey buildings as source code. A single `.dsl` file compiles atomically into a validated `ProjectDocument` with shared wall junctions, connected room topology, 3D PBR surfaces, conical and pitched roofs, and vector architectural sheets (PDF, SVG, and DXF).

Every compiled project embeds its source in `project.dsl` (`authoring: 'code'`), so code-first buildings stay editable in **Code Mode** across saves, JSON exports, Git diffs, and AI agent sessions.

## A complete building in 35 lines

```kerros
project "Nordic Courtyard Studio" {
  origin (24.942, 60.168)
  facing south
  basemap plan
  city-buildings off
  lighting day
  view 3d
  initial site
}

building main "Studio" exterior brick

floor ground "Ground Floor" elevation 0m height 3.4m code "0" {
  grid x [0, 6m, 11m] y [0, 4.5m, 8.5m]

  room studio "Main Studio" grid (0..1, 0..2) material oak
  room kitchen "Kitchen" grid (1..2, 1..2) material tile
  room bath "Bath" grid (1..2, 0..1) material tile

  door between studio and kitchen width 1.2m swing into kitchen
  door between studio and bath width 0.9m swing into bath
  door main_entry "Front Entry" on studio.south at 50% width 1.2m type double swing into studio

  window on studio.north at 35% width 2.2m sill 0.9m
  window on studio.north at 72% width 2.2m sill 0.9m
  window on kitchen.east at 50% width 1.6m sill 1.0m

  fixture dining "Work Table" in studio against north at 50% size 2.6m x 1.1m
  fixture counter "Kitchen Counter" in kitchen against east at 50% size 3.0m x 0.65m
  fixture shower "Shower" in bath against north at 25%
}

roof on main floor ground color "#2e3844" {
  section at (-0.6, -0.6) size 12.2m x 9.7m ridge (0.8, 4.25) (10.2, 4.25) eave 3.55m peak 6.2m
}

expect all-reachable
expect lint-clean profile residential
expect total.area >= 85m2
```

## Coordinates, units, and orientation

- **Coordinate frame:** Right-handed local metres (`+x` East, `+y` North, `+z` Up).
- **Units:** `m` (default), `cm`, `mm`, `m2`, `%`, and `deg`. Numeric literals without a suffix default to metres.
- **Site bearing:** `origin (lng, lat, bearing)` or `bearing <deg>` rotates the local frame **clockwise** from True North so `+y` points toward the compass heading. Use `facing south|west|north|east` inside `project { ... }` for cardinal shorthand (`south = 0°`, `west = 90°`, `north = 180°`, `east = 270°`).

## Project header & viewer defaults

Project-level viewer defaults compile into `ProjectDocument.viewDefaults` so opening a project restores its intended map and lighting setup automatically:

```kerros
project "Olavinlinna · Savonlinna (1475)" {
  origin (28.9011, 61.8639, -21.38)
  basemap map            # map | plan
  city-buildings off     # on | off (hides surrounding 3D extrusions)
  cadastre off           # on | off
  lighting day           # auto | day | evening
  view 3d                # 2d | 3d | walk
  labels on              # on | off
  floor-plan on          # on | off
  excavation on          # on | off
  coverage off           # on | off
  datum "Courtyard = 0 m"
  initial site           # floor id or `site` (outdoor roof view)
}
```

When a building is placed over a real vector map (`basemap map`), Kerros automatically masks out underlying 3D city extrusions and flat basemap building fills beneath your drawn footprint.

## Walk between buildings

Open **Central Helsinki · Multi-Building DSL** in the reference editor and select **Walk**. Start in **Outdoor site** to explore the square. Use the floor picker to enter **Station · Main Concourse** or **Station · Mezzanine & Gallery**. The neighboring buildings stay visible through the station windows. Selecting **Outdoor site** from inside the station brings you back to the square.

To model a district, use a single origin for the whole site. Give each floor a unique ID and assign it to a building with `building <id>`. Set elevations relative to the same street level, even when the buildings have different storey heights. The following example opens in the courtyard between two buildings.

```kerros
project "Courtyard" {
  origin (24.9438, 60.1712)
  basemap plan
  view 3d
  camera bearing -16 pitch 46
  initial site
}

building west "Workshop" exterior brick
building east "Gallery" exterior limestone

floor workshop "Workshop floor" building west elevation 0m height 4m {
  room studio "Studio" polygon (-16,-6) (-6,-6) (-6,6) (-16,6)
  door workshop_entry "Courtyard arch" on studio.east at 50% width 2m height 3m type arch
}

floor gallery "Gallery floor" building east elevation 0m height 5m {
  room hall "Hall" polygon (6,-6) (16,-6) (16,6) (6,6)
  door gallery_entry "Gallery entrance" on hall.west at 50% width 2m height 3m type double
}

site {
  room court "Courtyard" polygon (-6,-6) (6,-6) (6,6) (-6,6) kind parcel material paving independent
}
```

Use `part` inside a building block for non-walkable features such as a clock tower or a projecting vault. Use a floor with rooms for any level a visitor can enter.

## Rooms and non-orthogonal geometry

Rooms can be declared by structural grid, coordinates, relative adjacency, multi-room spans, arbitrary polygons, or enclosed curved wall loops:

```kerros
# 1. Structural grid axes
grid x [0, 4.5m, 9m, 14m] y [0, 4m, 8m]
room lobby "Lobby" grid (0..1, 0..1) material terrazzo

# 2. Relative placement & multi-room span
room office_a "Office A" right-of lobby align start size 4.5m x 4m material oak
room hall "Gallery" above [lobby, office_a] depth 4m separated-by boundary

# 3. Non-orthogonal polygon rooms (bastions, octagons, angled wings)
room bastion "Thick Bastion" polygon (32.5, -24.5) (39.5, -31) (52.5, -27) (47, -11) (35.5, -11) material stone thickness 1.1m

# 4. Curved arc walls + enclosed room (round towers, apses, curved facades)
wall chord (-28.5, 23.0) (-14.5, 23.0) thickness 1.1m material stone
wall drum (-28.5, 23.0) arc (-14.5, 23.0) radius 7.8m cw major segments 28 thickness 1.1m material stone
room bell_tower "Kellotorni" enclose (-21.5, 26.4) material stone
```

Use `hole in <room> ...` for floor voids/atriums and `slope on <room> from (x0,y0) <high> to (x1,y1) <low>` for vehicle or pedestrian ramps.

## Doors, windows, fixtures, and vertical circulation

Prefer **relationship-first** clauses so openings and furniture follow room geometry automatically without manual coordinate math:

```kerros
# Automatic shared-wall door & unwalled open passage
door between lobby and office_a width 1.1m swing into office_a
opening between lobby and hall at 50% width 2.4m

# Openings on a room edge or named wall/arc
door entry "Main Entrance" on lobby.south at 50% width 1.6m type double swing into lobby
window on drum at 25% width 0.85m sill 1.4m
window on drum at 50% width 0.9m sill 1.4m

# Room-anchored fixtures
fixture dining "Table" in office_a against north at 50% margin 0.4m size 2.4m x 1.0m
fixture lamp "Courtyard Lantern" at (10, -4) size 0.6m x 0.6m height 3.4m

# Multi-floor stairs & elevators (declare once on the lowest served floor)
stair tower_stair "Spiral Stair" at (-21.5, 27.5) size 3.4m x 3.4m model spiral serves [ground, upper, high, towers]
elevator main_lift "Lift" in lobby against west at 50% size 2.2m x 2.0m doors [front] serves [ground, upper, high]
```

## Reuse: variables, templates, loops, conditionals, and floor inheritance

```kerros
let wall_t = 1.1m

template round_tower(prefix, label, cx, cy) {
  wall "{prefix}_chord" (cx - 7, cy) (cx + 7, cy) thickness wall_t material stone
  wall "{prefix}_arc" (cx - 7, cy) arc (cx + 7, cy) radius 7.8m cw major segments 28 thickness wall_t material stone
  room "{prefix}_room" "{label}" enclose (cx, cy + 3.5) material stone
  door on "{prefix}_chord" at 50% width 1.3m
}

floor upper "Upper Level" extends ground elevation 4.4m height 3.8m code "1" {
  # Inherits ground-floor layout; override or add level-specific spaces here
}
```

`for i in 1..4 { ... }` and `if cond { ... } else { ... }` expand deterministically at compile time.

## Editing an imported building

When you add an OpenStreetMap or basemap building in Code Mode, the importer writes the floor outline once. Change the polygon in the shared template to move its walls and window rows together. The roof and outdoor parcel have separate outlines so you can adjust their overhang and setback independently.

```kerros
template plate(id) {
  room "{id}_hall" "Hall" polygon (0,0) (20,0) (20,14) (0,14) independent
  hole in "{id}_hall" at (8,5) size 4m x 4m
  wall "{id}" around "{id}_hall" thickness 0.4m material brick
  windows "Facade" on "{id}" bay 4m width 2m min-edge 3.2m
}

for level in 1..6 {
  floor "f{level}" "Level {level}" elevation (level - 1) * 3.6m height 3.6m {
    use plate("f{level}")
    if level == 1 {
      door entry on f1_e0 at 10m width 2m
    }
    for i, x, y in (3,3) (17,3) (3,11) (17,11) {
      fixture column "col_{i}" "Column" at (x,y) size 0.5m x 0.5m height 3.5m
    }
  }
}
```

- `wall f1 around f1_hall` follows a previously declared `independent` room and its holes. The first outer edge is `f1_e0`, running from the first vertex to the second. The first edge of the first courtyard is `f1_h0_0`. Check door references if you reorder vertices.
- `windows ... on f1` fills the outer edges, skipping doors. `min-edge` excludes short edges without changing the window spacing. Target a specific edge to add courtyard windows.
- A point loop binds a zero-based index and two coordinates. Add or remove a pair to change the fixture layout.
- The importer groups consecutive upper storeys and keeps floors with mapped rooms, partitions or points of interest separate. To customize just one repeated floor, put its extra statements inside an `if level == 3 { ... }` block.

## 3D roofs, outdoor sites, zones, and portals

```kerros
roof on main floor towers color "#2e3844" {
  cone at (-21.5, 26.44) radius 9.2m eave 18.35m peak 28.8m segments 32
  section at (-13.4, 8.6) size 22.3m x 21.8m ridge (-10.5, 19.5) (6.5, 19.5) eave 14.15m peak 20.2m
}

site {
  room courtyard "Great Courtyard" polygon (-16, -18.5) (34, -18.5) (35.5, -11) (-17, 9.5) material paving independent
  fixture tree "Silver Birch" at (19, 13) size 4.2m x 4.2m height 9.0m
}

portal courtyard <-> palace via palace_portal attests confirmed
zone ceremonial "Royal Halls" spaces [palace, knights_hall] purpose "ceremonial"
```

::: tip Showing roofs in 3D
Select **`OUT · Outdoor site`** in the editor's floor dropdown to view full building exteriors with roofs and spires. Selecting an interior floor lifts the roof cleanly for a cutaway inspection.
:::

## Compile-time architectural assertions (`expect`)

Validate topology, circulation, lint rules, and area targets directly inside your source file:

```kerros
expect all-reachable
expect connected courtyard and towers.belfry
expect lint-clean profile residential
expect total.area >= 7000m2
expect studio.area >= 24m2
```

Any failing `expect` reports an exact `line:column` diagnostic in Code Mode, the CLI compiler, and MCP tool responses.

## Code Mode, round-trip decompile, and vector exports

Open **Code Mode** in the editor (via the **Code** button in the top bar, **New code-first project**, or the **Olavinlinna · Code-First Castle** sample) to:

- Edit `.dsl` live with synchronized line numbers, resizable sidebar width, and instant 2D/3D recompilation (`Cmd/Ctrl+Enter` or **Live** auto-run).
- Decompile any visual floor plan back into clean DSL with **From plan** (`projectToDsl`).
- Export production architectural drawings directly from the toolbar or programmatically:
  - **PDF** (`exportArchitecturalPdf`): multi-page ISO A3/A4/A2 landscape vector sheets with seamless mitered & unioned wall poché, circular spiral stairs, door swings, room area schedules, title blocks, and metric scales.
  - **SVG** (`exportArchitecturalSvg`): crisp dimensioned architectural sheets.
  - **DXF** (`exportArchitecturalDxf`): AutoCAD R12 layer-organized CAD drawings.

Continue with the [MCP server & live bridge guide](./mcp) or the complete [DSL & drawing export API reference](/reference/dsl).
