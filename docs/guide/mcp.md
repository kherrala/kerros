# MCP server & live bridge

Kerros ships a Model Context Protocol (MCP) server (`kerros-mcp`) and an HTTP/SSE live editor bridge so external AI coding agents (Claude Desktop, Claude Code, Cursor, Antigravity, or custom MCP clients) can inspect DSL syntax, compile buildings, apply surgical mutations, validate topology, and capture live 2D/3D screenshots directly inside a running browser editor.

## Two operating modes

1. **Live Bridge Mode** — connects `kerros-mcp` to the local Kerros bridge (`KERROS_BRIDGE_URL`, default `http://127.0.0.1:3001`). Every `execute_dsl` or `apply_mutations` call updates the open browser editor tab in real time, and `render_view` can capture live WebGL 3D or 2D canvas screenshots.
2. **Headless Mode** — runs with no browser attached. `kerros-mcp` compiles DSL in memory, persists portable JSON when `KERROS_PROJECT_FILE` is set, runs reachability and lint analysis, and renders vector architectural SVG views.

## Starting the MCP server and live bridge

Run the dev server (which includes the local `/api/bridge` endpoint) and launch the MCP stdio server:

```sh
# 1. Start the editor & bridge server
npm run dev

# 2. In your MCP client, run the stdio MCP server
npm run mcp
```

Or configure your MCP client directly:

```json
{
  "mcpServers": {
    "kerros": {
      "command": "npx",
      "args": ["vite-node", "server/mcpCli.ts"],
      "env": {
        "KERROS_BRIDGE_URL": "http://127.0.0.1:3001"
      }
    }
  }
}
```

In the editor, toggle **MCP Live** in the home header or the **MCP bridge** pill inside Code Mode to attach the active tab to the bridge.

## Exposed MCP tools

| Tool | Purpose |
| --- | --- |
| `describe_dsl` | Returns schema-backed documentation of Kerros DSL primitives, syntax clauses, valid enums (`materials`, `fixtureModels`, `exteriorPresets`, `stairModels`, `ambiencePresets`, `lintCodes`), and starter templates by topic (`overview`, `rooms`, `walls`, `openings`, `fixtures`, `roofs`, `structure`, `expect`, `enums`, `templates`, `all`). |
| `execute_dsl` | Compiles a Kerros Floorplan DSL program atomically, embeds the source as a code-first project, checks `expect` assertions and semantic lint rules, and pushes the result to the live editor (or headless store). |
| `get_dsl` | Returns the stored `project.dsl.source` (or decompiles the current visual plan via `projectToDsl`) so agents can read and refine existing buildings without losing visual edits. |
| `apply_mutations` | Applies targeted transactional mutations (`add_room`, `move_junction`, `add_opening`, etc.) for fine-grained edits to an existing document. |
| `get_scene_info` | Returns structured floor summaries, net room areas, vertical connections, reachability diagnostics, isolated spaces, and lint warnings. |
| `render_view` | Captures a live 2D/3D browser screenshot (PNG via bridge) or renders a dimensioned architectural SVG plan, optionally switching floor, view mode (`2d`, `3d`, `walk`), or `stack` cutaway first. |
| `get_bridge_status` | Reports whether a live editor tab is connected and the active project metadata. |

## MCP resources

In addition to tools, `kerros-mcp` exposes two read-only MCP resources:

- `kerros://dsl/reference` — Concise syntax reference for the Kerros Floorplan DSL.
- `kerros://dsl/templates` — Ready-to-compile starter templates (studio, residential house, multi-floor office, etc.).

## Recommended agent workflow

1. Call `describe_dsl` with the topics relevant to the task (for example `rooms`, `openings`, `roofs`, `enums`) so the agent uses exact declarative clauses instead of guessing coordinates.
2. Author or refine the building using `execute_dsl` (or read an existing project first with `get_dsl`), including `expect all-reachable` and `expect lint-clean` inside the DSL.
3. Inspect structured metrics with `get_scene_info` and visually verify the result in 2D and 3D with `render_view`.

The same `describe_dsl`, `execute_dsl`, and `get_dsl` tools are also integrated into Kerros's built-in [AI drawing import](./ai-import) backend so Claude can combine calibrated drawing tracing with declarative DSL authoring.
