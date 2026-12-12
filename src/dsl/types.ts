import type { ProjectDocument } from '../model/types';

export type DslSeverity = 'error' | 'warning';

export interface DslDiagnostic {
  severity: DslSeverity;
  code: string;
  message: string;
  line: number;
  column: number;
}

export interface DslCompileOptions {
  /** Reuse an existing project ID so live rebuilds keep persistence identity stable. */
  projectId?: string;
  /** Optional custom building ID mapper (defaults to `b:${key}`). */
  buildingId?: (key: string) => string;
  /** Optional custom floor ID mapper (defaults to `f:${key}`). */
  floorId?: (key: string) => string;
  /** Default WGS84 origin when the source omits `project { origin ... }`. */
  defaultOrigin?: [number, number] | [number, number, number];
  /** Default datum label when omitted. */
  defaultDatum?: string;
  /** Default wall thickness in metres (defaults to 0.2 m). */
  defaultWallThickness?: number;
  /** Default storey height in metres (defaults to 3.2 m). */
  defaultFloorHeight?: number;
}

export interface DslSymbolMap {
  buildings: Record<string, string>;
  floors: Record<string, string>;
  rooms: Record<string, string>;
  walls: Record<string, string>;
  objects: Record<string, string>;
  zones: Record<string, string>;
}

export type DslCompileResult =
  | {
      ok: true;
      project: ProjectDocument;
      diagnostics: DslDiagnostic[];
      symbols: DslSymbolMap;
      /** Optional basemap preference declared via `project { basemap plan | map }`. */
      basemap?: 'plan' | 'host';
    }
  | {
      ok: false;
      diagnostics: DslDiagnostic[];
    };

export interface FloorDescription {
  id: string;
  buildingId: string;
  name: string;
  elevation: number;
  height: number;
  mezzanine?: boolean;
  spaceCount: number;
  totalAreaM2: number;
  wallCount: number;
  virtualBoundaryCount: number;
  doorCount: number;
  windowCount: number;
  spaces: SpaceDescription[];
}

export interface SpaceDescription {
  id: string;
  name: string;
  kind: string;
  areaM2: number;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
  center: [number, number];
  adjacentTo: string[];
  zones: string[];
}

export interface VerticalDescription {
  id: string;
  name: string;
  kind: 'stairs' | 'elevator';
  model?: string;
  travel?: 'up' | 'down';
  servedFloorIds: string[];
  position: [number, number];
}

export interface ProjectDescription {
  id: string;
  name: string;
  origin: [number, number] | [number, number, number];
  buildingCount: number;
  floorCount: number;
  spaceCount: number;
  totalAreaM2: number;
  portalCount: number;
  zoneCount: number;
  floors: FloorDescription[];
  vertical: VerticalDescription[];
  zones: { id: string; name: string; purpose?: string; connects?: string; spaceCount: number }[];
  reachability: {
    components: string[][];
    isolatedSpaceIds: string[];
  };
  summary: string;
}

export type LintProfile = 'standard' | 'residential';

export interface LintOptions {
  /** Advisory rule profile: 'standard' (default) or 'residential' (adds daylight/habitability checks). */
  profile?: LintProfile;
}

export interface LintDiagnostic {
  severity: 'warning' | 'info';
  code:
    | 'W_EMPTY_FLOOR'
    | 'W_UNREACHABLE_SPACE'
    | 'W_ZERO_OPENINGS_ROOM'
    | 'W_DISCONNECTED_FLOOR'
    | 'W_NARROW_DOOR'
    | 'W_STEEP_STAIR'
    | 'W_ORPHAN_ELEVATOR'
    | 'W_NO_ENTRANCE'
    | 'W_DOOR_SWING_BLOCKED'
    | 'W_FIXTURE_OUTSIDE_ROOM'
    | 'W_HABITABLE_NO_WINDOW';
  message: string;
  entityId?: string;
  floorId?: string | null;
}

export interface DslDecompileOptions {
  /** Decimal places for metric coordinates (default 3). */
  precision?: number;
}
