# Getting started

Kerros is an indoor-mapping toolkit shipped as four composable packages:

| Package | What it is | Depends on |
| --- | --- | --- |
| **`@kerros/schema`** | The data model, declarative Floorplan DSL compiler/linter, geometry, routing, and vector PDF/SVG/DXF export. No React, no MapLibre, no browser storage. | — |
| **`@kerros/viewer`** | `FloorViewer`, a read-only 2D/3D floor viewer, plus the live-status contract. | React, MapLibre, Three.js |
| **`@kerros/editor`** | `FloorEditor` (visual + Code Mode DSL editor), browser adapters and CAD/SVG conversion. | React, MapLibre, Three.js |
| **`@kerros/server`** | PDF/DWG extraction, OpenCV/OCR analysis, streamed AI import, and the `kerros-mcp` server. | Node.js 22+; native analysis tools as needed |

The viewer and editor re-export the schema APIs. The server is a separate optional package; its
heavy extraction and analysis dependencies stay out of browser bundles. See the
[server reference](/reference/server) and [CAD conversion API](/reference/import) for the boundary.

## Installation

```sh
npm install @kerros/viewer maplibre-gl three react react-dom
```

`react`, `react-dom`, `maplibre-gl` and `three` are peer dependencies — Kerros uses the copies your app already has.

Import the stylesheet once (it bundles MapLibre's own CSS):

```ts
import '@kerros/viewer/styles.css';
```

## Embed the viewer

The viewer renders a `ProjectDocument`. The quickest way to get one is `parseExport`, which reads a portable Kerros JSON export:

```tsx
import { createRoot } from 'react-dom/client';
import { FloorViewer, parseExport } from '@kerros/viewer';
import { setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import '@kerros/viewer/styles.css';

setWorkerUrl(maplibreWorkerUrl);
const { project, assets } = parseExport(await (await fetch('/site.json')).text());

createRoot(document.getElementById('app')!).render(
  <FloorViewer project={project} assets={assets} threeD showLabels />,
);
```

The worker URL import is Vite syntax. Configure MapLibre's worker with your bundler's equivalent
before mounting a viewer or editor. You only need to do this once per application.

That's a complete, read-only floor plan in 2D or 3D. See [The viewer](./viewer) for the full prop list.

## Embed the editor

The editor needs a few host **adapters** — where projects and images are stored, and (optionally) a live status feed and a basemap:

```tsx
import { FloorEditor, LocalProjectRepository, IndexedAssetRepository, emptyProject, geoOrigin } from '@kerros/editor';
import '@kerros/editor/styles.css';

const adapters = { projects: new LocalProjectRepository(), assets: new IndexedAssetRepository() };
const project = emptyProject(geoOrigin([24.94, 60.17]), 'My site');

<FloorEditor project={project} adapters={adapters} />;
```

See [The editor](./editor) for adapters, modes, deep links and the status-panel slot.

## Author a building with the Floorplan DSL

Prefer declarative code over imperative mutations? Write your building in Kerros DSL and compile it into a validated, code-first `ProjectDocument` (complete with embedded source, 3D roofs, and vector PDF/SVG/DXF export):

```ts
import { compileDsl, exportArchitecturalPdf } from '@kerros/schema';

const compiled = compileDsl(`
  project "Studio" { origin (24.942, 60.168) basemap plan view 3d }
  floor ground "Ground" elevation 0m height 3.2m {
    room hall "Hall" at (0, 0) size 6m x 4m material oak
    room study "Study" right-of hall size 4m x 4m material oak
    door between hall and study width 1.0m swing into study
    door on hall.south at 50% width 1.1m swing into hall
  }
  expect all-reachable
  expect lint-clean
`);

if (compiled.ok) {
  const pdfBytes = exportArchitecturalPdf(compiled.project, { paperSize: 'A3' });
}
```

Read the full [Floorplan DSL guide](./dsl), connect AI agents via the [MCP server & live bridge](./mcp), or browse the [DSL & drawing export API reference](/reference/dsl).

## Build a project with low-level mutations

To run the reference applications, start with [the Docker development stack](./development): `make up` runs the apps, documentation and importer. The [MML vector maps](./mml-maps) and [Import features](./ai-import) guides link to the optional API-key setup.

`@kerros/schema` is a pure, framework-free core. This complete example creates two connected spaces,
separates them with a virtual boundary and computes a route through their open passage:

<<< ../snippets/connected-plan.ts

Call `createConnectedPlan()` to get the validated, frozen `project`, its two spaces and the route.
All positions are local metres. `applyMutations` applies the sequence atomically and synchronizes
the shared geometry; there are no duplicate room outlines to maintain.

Schema operations do not save the document. Persist successful changes through your host or export
them using the [portable format](/reference/portable-format). Continue with [Core concepts](./concepts)
and [Space geometry](./geometry).
