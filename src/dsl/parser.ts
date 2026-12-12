import { tokenize, type Token, type TokenKind } from './lexer';
import type { DslDiagnostic } from './types';

export type Expr =
  | { kind: 'number'; value: number; unit?: Token['unit']; line: number; column: number }
  | { kind: 'string'; value: string; line: number; column: number }
  | { kind: 'ident'; name: string; line: number; column: number }
  | { kind: 'unary'; op: '-'; operand: Expr; line: number; column: number }
  | { kind: 'binary'; op: '+' | '-' | '*' | '/'; left: Expr; right: Expr; line: number; column: number };

export interface PointExpr {
  x: Expr;
  y: Expr;
  line: number;
  column: number;
}

export type Side = 'north' | 'south' | 'east' | 'west';
export type Relation = 'right-of' | 'east-of' | 'left-of' | 'west-of' | 'above' | 'north-of' | 'below' | 'south-of';
export type Align = 'start' | 'center' | 'end';

export interface ProjectStmt {
  kind: 'project';
  name: string;
  origin?: [Expr, Expr, Expr?];
  bearing?: Expr;
  facing?: Side;
  basemap?: 'plan' | 'host';
  viewMode?: '2d' | '3d' | 'walk';
  cityBuildings?: boolean;
  cadastre?: boolean;
  showLabels?: boolean;
  showPlan?: boolean;
  excavation?: boolean;
  coverage?: boolean;
  lighting?: 'auto' | 'day' | 'evening';
  cameraBearing?: Expr;
  cameraPitch?: Expr;
  datum?: string;
  description?: string;
  initial?: string;
  line: number;
  column: number;
}

export interface GridStmt {
  kind: 'grid';
  x?: Expr[];
  y?: Expr[];
  line: number;
  column: number;
}

export interface CondExpr {
  op: '==' | '!=' | '<' | '<=' | '>' | '>=';
  left: Expr;
  right: Expr;
  line: number;
  column: number;
}

export interface IfStmt<T> {
  kind: 'if';
  cond: CondExpr;
  thenBody: T[];
  elseBody: T[];
  line: number;
  column: number;
}

export interface TemplateStmt {
  kind: 'template';
  name: string;
  params: string[];
  body: FloorItem[];
  line: number;
  column: number;
}

export interface UseStmt {
  kind: 'use';
  name: string;
  args: Expr[];
  line: number;
  column: number;
}

export interface RoomAnchor {
  room: string;
  against?: Side;
  at?: Expr | 'center';
  margin?: Expr;
}

export interface PassageOpeningStmt {
  kind: 'passage';
  a: string;
  b: string;
  offset?: Expr;
  width?: Expr;
  line: number;
  column: number;
}

export interface LetStmt {
  kind: 'let';
  name: string;
  expr: Expr;
  line: number;
  column: number;
}

export interface BuildingPartStmt {
  kind: 'part';
  id: string;
  name?: string;
  building?: string;
  shape: { mode: 'polygon'; points: PointExpr[] } | { mode: 'rect'; at: PointExpr; width: Expr; depth: Expr };
  base?: Expr;
  height: Expr;
  material?: string;
  color?: string;
  metadata?: Record<string, string | number>;
  line: number;
  column: number;
}

export interface BuildingStmt {
  kind: 'building';
  id: string;
  name?: string;
  exterior?: string;
  sourceId?: string | number;
  metadata?: Record<string, string | number>;
  parts?: BuildingPartStmt[];
  line: number;
  column: number;
}

export interface FloorStmt {
  kind: 'floor';
  id: string | null; // null represents outdoor `site`
  name?: string;
  extendsFloor?: string;
  building?: string;
  elevation?: Expr;
  height?: Expr;
  mezzanine?: boolean;
  code?: string;
  light?: { kelvin: Expr; level: Expr; tint?: string };
  ambience?: { preset: string; level?: Expr };
  body: FloorItem[];
  line: number;
  column: number;
}

export interface ForStmt<T> {
  kind: 'for';
  variable: string;
  from: Expr;
  to: Expr;
  body: T[];
  line: number;
  column: number;
}

export interface RoomStmt {
  kind: 'room';
  id: string;
  name?: string;
  objectKind?: string;
  placement:
    | { mode: 'at'; at: PointExpr; width: Expr; depth: Expr }
    | { mode: 'relative'; relation: Relation; ref: string; align: Align; gap?: Expr; width: Expr; depth: Expr }
    | { mode: 'span'; relation: Relation; refs: string[]; extent: Expr; gap?: Expr }
    | { mode: 'grid'; x0: Expr; x1: Expr; y0: Expr; y1: Expr }
    | { mode: 'polygon'; points: PointExpr[] }
    | { mode: 'enclose'; point: PointExpr };
  wallThickness?: Expr;
  wallHeight?: Expr;
  ceilingHeight?: Expr;
  material?: string;
  color?: string;
  category?: string;
  separatedBy?: 'wall' | 'boundary';
  openSides: Side[];
  independent?: boolean;
  spans?: string[];
  ambience?: { preset: string; level?: Expr };
  line: number;
  column: number;
}

export type LinearStep =
  | { kind: 'point'; pt: PointExpr }
  | { kind: 'arc'; to: PointExpr; radius: Expr; cw: boolean; major: boolean; segments?: Expr };

export interface LinearStmt {
  kind: 'wall' | 'fence' | 'boundary';
  id?: string;
  around?: string;
  steps: LinearStep[];
  closed: boolean;
  thickness?: Expr;
  height?: Expr;
  material?: string;
  color?: string;
  line: number;
  column: number;
}

export type ExpectCheck =
  | { kind: 'all-reachable' }
  | { kind: 'lint-clean'; profile?: 'standard' | 'residential' }
  | { kind: 'connected'; a: string; b: string }
  | { kind: 'metric'; target: string; prop: 'area' | 'width' | 'depth'; op: CondExpr['op']; value: Expr };

export interface ExpectStmt {
  kind: 'expect';
  check: ExpectCheck;
  line: number;
  column: number;
}

export interface OpeningStmt {
  kind: 'door' | 'window' | 'gate';
  id?: string;
  name?: string;
  host: { room: string; side: Side } | { wall: string } | { between: [string, string] };
  offset: Expr;
  width?: Expr;
  height?: Expr;
  sill?: Expr;
  bay?: Expr;
  minEdge?: Expr;
  margin?: Expr;
  color?: string;
  doorType?: 'hinged' | 'sliding' | 'double' | 'storefront' | 'revolving' | 'arch' | 'vestibule';
  doorHinge?: 'left' | 'right';
  doorSwing?: 'in' | 'out' | 'left' | 'right' | 1 | -1 | { into: string };
  wheelchair?: 'yes' | 'limited' | 'no';
  access?: string;
  line: number;
  column: number;
}

export interface VerticalStmt {
  kind: 'stair' | 'elevator';
  id?: string;
  name?: string;
  at?: PointExpr;
  anchor?: RoomAnchor;
  width?: Expr;
  depth?: Expr;
  rotation?: Expr;
  stairModel?: string;
  travel?: 'up' | 'down';
  wellGroup?: string;
  doorSides?: string[];
  serves?: string[];
  line: number;
  column: number;
}

export interface ObjectStmt {
  kind: 'object';
  objectKind: string;
  id?: string;
  name?: string;
  at?: PointExpr;
  anchor?: RoomAnchor;
  width?: Expr;
  depth?: Expr;
  height?: Expr;
  baseHeight?: Expr;
  rotation?: Expr;
  model?: string;
  material?: string;
  color?: string;
  category?: string;
  symbol?: string;
  range?: Expr;
  fov?: Expr;
  kelvin?: Expr;
  intensity?: Expr;
  mountHeight?: Expr;
  line: number;
  column: number;
}

export interface SlopeStmt {
  kind: 'slope';
  room: string;
  from: PointExpr;
  high: Expr;
  to: PointExpr;
  low: Expr;
  line: number;
  column: number;
}

export interface HoleStmt {
  kind: 'hole';
  room: string;
  shape: { mode: 'rect'; at: PointExpr; width: Expr; depth: Expr } | { mode: 'polygon'; points: PointExpr[] };
  line: number;
  column: number;
}

export interface ZoneStmt {
  kind: 'zone';
  id: string;
  name?: string;
  spaces: string[];
  zones: string[];
  purpose?: string;
  connects?: 'all' | 'adjacent' | 'up' | 'down';
  line: number;
  column: number;
}

export interface PortalStmt {
  kind: 'portal';
  id?: string;
  name?: string;
  a: string;
  b: string;
  directed: boolean;
  via?: string;
  attests?: 'confirmed' | 'assumed' | 'none';
  line: number;
  column: number;
}

interface PointLoop {
  kind: 'points';
  index: string;
  x: string;
  y: string;
  points: PointExpr[];
  body: FloorItem[];
  line: number;
  column: number;
}

export type FloorItem =
  | LetStmt
  | GridStmt
  | PointLoop
  | ForStmt<FloorItem>
  | IfStmt<FloorItem>
  | UseStmt
  | RoomStmt
  | LinearStmt
  | OpeningStmt
  | PassageOpeningStmt
  | VerticalStmt
  | ObjectStmt
  | SlopeStmt
  | HoleStmt;

export type RoofMaterialKeyword = 'roof' | 'glass' | 'brick' | 'stone' | 'copper' | 'zinc' | 'tile' | 'slate' | 'metal';

export type RoofSectionItem =
  | {
      kind: 'cone' | 'dome' | 'onion';
      at?: PointExpr;
      radius?: Expr;
      shape?: { mode: 'polygon'; points: PointExpr[] } | { mode: 'rect'; at: PointExpr; width: Expr; depth: Expr };
      eave: Expr;
      peak: Expr;
      segments?: Expr;
      material?: RoofMaterialKeyword;
      color?: string;
      line: number;
      column: number;
    }
  | {
      kind: 'skillion';
      shape: { mode: 'polygon'; points: PointExpr[] } | { mode: 'rect'; at: PointExpr; width: Expr; depth: Expr };
      direction?: Expr;
      ridge?: [PointExpr, PointExpr];
      eave: Expr;
      peak: Expr;
      material?: RoofMaterialKeyword;
      color?: string;
      line: number;
      column: number;
    }
  | {
      kind: 'section';
      shape: { mode: 'polygon'; points: PointExpr[] } | { mode: 'rect'; at: PointExpr; width: Expr; depth: Expr };
      ridge?: [PointExpr, PointExpr];
      eave: Expr;
      peak: Expr;
      material?: RoofMaterialKeyword;
      color?: string;
      line: number;
      column: number;
    };

export interface RoofStmt {
  kind: 'roof';
  building?: string;
  floor?: string;
  color?: string;
  sections: RoofSectionItem[];
  line: number;
  column: number;
}

export type TopItem =
  | ProjectStmt
  | LetStmt
  | GridStmt
  | TemplateStmt
  | BuildingStmt
  | BuildingPartStmt
  | FloorStmt
  | RoofStmt
  | ForStmt<TopItem>
  | IfStmt<TopItem>
  | ZoneStmt
  | PortalStmt
  | ExpectStmt;

export interface ParsedProgram {
  items: TopItem[];
  diagnostics: DslDiagnostic[];
}

const SIDES = /*#__PURE__*/ new Set<string>(['north', 'south', 'east', 'west']);
const ROOF_MATERIAL_SET = /*#__PURE__*/ new Set<string>([
  'roof',
  'glass',
  'brick',
  'stone',
  'copper',
  'zinc',
  'tile',
  'slate',
  'metal',
]);
const RELATIONS = /*#__PURE__*/ new Set<string>([
  'right-of',
  'east-of',
  'left-of',
  'west-of',
  'above',
  'north-of',
  'below',
  'south-of',
]);

export function parseDsl(source: string): ParsedProgram {
  const { tokens, diagnostics } = tokenize(source);
  let pos = 0;

  const peek = (offset = 0): Token => tokens[Math.min(pos + offset, tokens.length - 1)];
  const next = (): Token => tokens[Math.min(pos++, tokens.length - 1)];
  const at = (kind: TokenKind) => peek().kind === kind;
  const atIdent = (word: string) => peek().kind === 'ident' && peek().text === word;
  const skipNewlines = () => {
    while (at('newline')) next();
  };
  const atStmtEnd = () => at('newline') || at('rbrace') || at('eof');

  const error = (code: string, message: string, tok = peek()) => {
    diagnostics.push({ severity: 'error', code, message, line: tok.line, column: tok.column });
  };

  const recoverLine = () => {
    while (!at('newline') && !at('rbrace') && !at('eof')) next();
    if (at('newline')) next();
  };

  const expect = (kind: TokenKind, expected: string): Token | null => {
    if (at(kind)) return next();
    error('E_SYNTAX', `Expected ${expected}, got '${peek().text || peek().kind}'.`);
    return null;
  };

  const expectIdent = (expected = 'identifier'): Token | null => {
    if (at('ident')) return next();
    error('E_SYNTAX', `Expected ${expected}, got '${peek().text || peek().kind}'.`);
    return null;
  };

  const expectStringOrIdent = (expected = 'name'): string | null => {
    if (at('string') || at('ident')) return next().text;
    error('E_SYNTAX', `Expected ${expected}, got '${peek().text || peek().kind}'.`);
    return null;
  };

  const parseExpr = (): Expr | null => parseAdd();

  const parseAdd = (): Expr | null => {
    let left = parseMul();
    if (!left) return null;
    while (at('plus') || at('minus')) {
      const opTok = next();
      const right = parseMul();
      if (!right) return null;
      left = {
        kind: 'binary',
        op: opTok.kind === 'plus' ? '+' : '-',
        left,
        right,
        line: opTok.line,
        column: opTok.column,
      };
    }
    return left;
  };

  const parseMul = (): Expr | null => {
    let left = parseUnary();
    if (!left) return null;
    while (at('star') || at('slash')) {
      const opTok = next();
      const right = parseUnary();
      if (!right) return null;
      left = {
        kind: 'binary',
        op: opTok.kind === 'star' ? '*' : '/',
        left,
        right,
        line: opTok.line,
        column: opTok.column,
      };
    }
    return left;
  };

  const parseUnary = (): Expr | null => {
    if (at('minus')) {
      const tok = next();
      const operand = parseUnary();
      if (!operand) return null;
      return { kind: 'unary', op: '-', operand, line: tok.line, column: tok.column };
    }
    if (at('plus')) {
      next();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): Expr | null => {
    const tok = peek();
    if (tok.kind === 'number') {
      next();
      return { kind: 'number', value: tok.value!, unit: tok.unit, line: tok.line, column: tok.column };
    }
    if (tok.kind === 'string') {
      next();
      return { kind: 'string', value: tok.text, line: tok.line, column: tok.column };
    }
    if (tok.kind === 'ident') {
      next();
      return { kind: 'ident', name: tok.text, line: tok.line, column: tok.column };
    }
    if (tok.kind === 'lparen') {
      next();
      const inner = parseExpr();
      expect('rparen', "')'");
      return inner;
    }
    error('E_EXPR', `Expected value or expression, got '${tok.text || tok.kind}'.`, tok);
    return null;
  };

  const parsePoint = (): PointExpr | null => {
    const lp = expect('lparen', "'('");
    if (!lp) return null;
    const x = parseExpr();
    if (!x) return null;
    expect('comma', "','");
    const y = parseExpr();
    if (!y) return null;
    expect('rparen', "')'");
    return { x, y, line: lp.line, column: lp.column };
  };

  const parseSize = (): { width: Expr; depth: Expr } | null => {
    const width = parseExpr();
    if (!width) return null;
    if (atIdent('x') || atIdent('X') || at('star')) next();
    else {
      error('E_SYNTAX', `Expected 'x' between width and depth, got '${peek().text || peek().kind}'.`);
      return null;
    }
    const depth = parseExpr();
    if (!depth) return null;
    return { width, depth };
  };

  const parseIdentList = (): string[] => {
    const list: string[] = [];
    const bracketed = at('lbracket');
    if (bracketed) next();
    while (!at('eof')) {
      if (bracketed) skipNewlines();
      if (bracketed && at('rbracket')) {
        next();
        break;
      }
      if (at('ident') || at('string')) {
        list.push(next().text);
      } else {
        break;
      }
      if (at('comma')) {
        next();
        continue;
      }
      if (bracketed) {
        skipNewlines();
        if (at('rbracket')) {
          next();
          break;
        }
      }
      break;
    }
    return list;
  };

  const parseLet = (): LetStmt | null => {
    const kw = next();
    const name = expectIdent('variable name');
    if (!name) return null;
    expect('eq', "'='");
    const expr = parseExpr();
    if (!expr) return null;
    return { kind: 'let', name: name.text, expr, line: kw.line, column: kw.column };
  };

  const parseProject = (): ProjectStmt | null => {
    const kw = next();
    const name = expectStringOrIdent('project name');
    if (!name) return null;
    const stmt: ProjectStmt = { kind: 'project', name, line: kw.line, column: kw.column };
    if (at('lbrace')) {
      next();
      while (!at('rbrace') && !at('eof')) {
        skipNewlines();
        if (at('rbrace') || at('eof')) break;
        if (atIdent('origin')) {
          next();
          expect('lparen', "'('");
          const lng = parseExpr();
          expect('comma', "','");
          const lat = parseExpr();
          let bearing: Expr | undefined;
          if (at('comma')) {
            next();
            bearing = parseExpr() ?? undefined;
          }
          expect('rparen', "')'");
          if (lng && lat) stmt.origin = bearing ? [lng, lat, bearing] : [lng, lat];
        } else if (atIdent('bearing')) {
          next();
          stmt.bearing = parseExpr() ?? undefined;
        } else if (atIdent('facing')) {
          next();
          const dir = expectIdent('north, east, south, or west');
          if (dir && SIDES.has(dir.text)) stmt.facing = dir.text as Side;
          else if (dir) error('E_INVALID_SIDE', `Invalid facing '${dir.text}'. Use north, east, south, or west.`, dir);
        } else if (atIdent('basemap')) {
          next();
          const bm = expectIdent('plan or map');
          if (bm && (bm.text === 'plan' || bm.text === 'map' || bm.text === 'host')) {
            stmt.basemap = bm.text === 'plan' ? 'plan' : 'host';
          } else if (bm) {
            error('E_INVALID_VALUE', `Basemap must be 'plan' or 'map', got '${bm.text}'.`, bm);
          }
        } else if (atIdent('view')) {
          next();
          let vm: string | null = null;
          if (
            at('number') &&
            (peek().value === 2 || peek().value === 3) &&
            peek(1).kind === 'ident' &&
            peek(1).text.toLowerCase() === 'd'
          ) {
            vm = `${next().value}d`;
            next();
          } else {
            vm = expectStringOrIdent('2d, 3d, or walk')?.toLowerCase() ?? null;
          }
          if (vm === '2d' || vm === '3d' || vm === 'walk') stmt.viewMode = vm;
          else if (vm) error('E_INVALID_VALUE', `View mode must be '2d', '3d', or 'walk', got '${vm}'.`);
        } else if (atIdent('lighting')) {
          next();
          const lm = expectIdent('auto, day, or evening');
          if (lm && (lm.text === 'auto' || lm.text === 'day' || lm.text === 'evening')) stmt.lighting = lm.text;
          else if (lm) error('E_INVALID_VALUE', `Lighting must be 'auto', 'day', or 'evening', got '${lm.text}'.`, lm);
        } else if (atIdent('camera')) {
          next();
          while (!atStmtEnd()) {
            if (atIdent('bearing')) {
              next();
              stmt.cameraBearing = parseExpr() ?? undefined;
            } else if (atIdent('pitch')) {
              next();
              stmt.cameraPitch = parseExpr() ?? undefined;
            } else {
              error('E_UNKNOWN_PROP', `Unknown camera clause '${peek().text}'. Use 'bearing' or 'pitch'.`);
              recoverLine();
              break;
            }
          }
        } else if (
          atIdent('city-buildings') ||
          atIdent('cadastre') ||
          atIdent('labels') ||
          atIdent('floor-plan') ||
          atIdent('excavation') ||
          atIdent('coverage')
        ) {
          const prop = next().text;
          const v = expectIdent('on, off, true, or false');
          if (v && (v.text === 'on' || v.text === 'true' || v.text === 'off' || v.text === 'false')) {
            const flag = v.text === 'on' || v.text === 'true';
            if (prop === 'city-buildings') stmt.cityBuildings = flag;
            else if (prop === 'cadastre') stmt.cadastre = flag;
            else if (prop === 'labels') stmt.showLabels = flag;
            else if (prop === 'floor-plan') stmt.showPlan = flag;
            else if (prop === 'excavation') stmt.excavation = flag;
            else stmt.coverage = flag;
          } else if (v) {
            error('E_INVALID_VALUE', `Expected 'on'/'off' or 'true'/'false' for ${prop}, got '${v.text}'.`, v);
          }
        } else if (atIdent('datum')) {
          next();
          stmt.datum = expectStringOrIdent('datum') ?? undefined;
        } else if (atIdent('description')) {
          next();
          stmt.description = expectStringOrIdent('description') ?? undefined;
        } else if (atIdent('initial')) {
          next();
          stmt.initial = expectStringOrIdent('initial floor') ?? undefined;
        } else {
          error('E_UNKNOWN_PROP', `Unknown project property '${peek().text}'.`);
          recoverLine();
          continue;
        }
        if (at('newline')) next();
      }
      expect('rbrace', "'}'");
    }
    return stmt;
  };

  const parseMetaPairs = (target: Record<string, string | number>) => {
    while (!atStmtEnd()) {
      const k = expectStringOrIdent('metadata key');
      if (!k) break;
      if (at('number')) {
        const n = Number(next().text);
        if (Number.isFinite(n)) target[k] = n;
      } else {
        const v = expectStringOrIdent('metadata value');
        if (v !== null) target[k] = v;
      }
    }
  };

  const parseSourceId = (): string | number | undefined => {
    if (atIdent('basemap')) next();
    if (at('number')) {
      const n = Number(next().text);
      return Number.isFinite(n) ? n : undefined;
    }
    return expectStringOrIdent('basemap source id') ?? undefined;
  };

  const parseBuildingPart = (defaultBuilding?: string): BuildingPartStmt | null => {
    const kw = next();
    const idTok = expectIdent('part id');
    if (!idTok) return null;
    let name: string | undefined;
    if (at('string')) name = next().text;
    let building = defaultBuilding;
    let shape: BuildingPartStmt['shape'] | null = null;
    let base: Expr | undefined;
    let height: Expr | null = null;
    let material: string | undefined;
    let color: string | undefined;
    const metadata: Record<string, string | number> = {};
    while (!atStmtEnd()) {
      if (atIdent('on') || atIdent('building')) {
        next();
        building = expectStringOrIdent('building id') ?? undefined;
      } else if (atIdent('polygon')) {
        next();
        const pts: PointExpr[] = [];
        while (at('lparen')) {
          const p = parsePoint();
          if (p) pts.push(p);
        }
        if (pts.length >= 3) shape = { mode: 'polygon', points: pts };
        else error('E_POLYGON', 'A building part polygon requires at least 3 points.', kw);
      } else if (atIdent('at')) {
        next();
        const atPt = parsePoint();
        if (atIdent('size')) next();
        const sz = parseSize();
        if (atPt && sz) shape = { mode: 'rect', at: atPt, width: sz.width, depth: sz.depth };
      } else if (atIdent('base') || atIdent('elevation') || atIdent('min-height')) {
        next();
        base = parseExpr() ?? undefined;
      } else if (atIdent('height')) {
        next();
        height = parseExpr();
      } else if (atIdent('material')) {
        next();
        material = expectStringOrIdent('material')?.toLowerCase();
      } else if (atIdent('color')) {
        next();
        color = expectStringOrIdent('color') ?? undefined;
      } else if (atIdent('meta')) {
        next();
        parseMetaPairs(metadata);
      } else {
        error('E_UNKNOWN_PROP', `Unknown part property '${peek().text}'.`);
        recoverLine();
        break;
      }
    }
    if (!shape || !height) {
      error('E_SYNTAX', `Building part '${idTok.text}' requires polygon/at+size and height.`, kw);
      return null;
    }
    return {
      kind: 'part',
      id: idTok.text,
      name,
      building,
      shape,
      base,
      height,
      material,
      color,
      ...(Object.keys(metadata).length ? { metadata } : {}),
      line: kw.line,
      column: kw.column,
    };
  };

  const parseBuilding = (): BuildingStmt | null => {
    const kw = next();
    const id = expectIdent('building id');
    if (!id) return null;
    const stmt: BuildingStmt = { kind: 'building', id: id.text, line: kw.line, column: kw.column };
    if (at('string')) stmt.name = next().text;
    while (!atStmtEnd() && !at('lbrace')) {
      if (atIdent('exterior')) {
        next();
        stmt.exterior = expectStringOrIdent('exterior preset') ?? undefined;
      } else if (atIdent('source')) {
        next();
        stmt.sourceId = parseSourceId();
      } else {
        error('E_UNKNOWN_PROP', `Unknown building property '${peek().text}'.`);
        recoverLine();
        return stmt;
      }
    }
    if (at('lbrace')) {
      next();
      while (!at('rbrace') && !at('eof')) {
        skipNewlines();
        if (at('rbrace') || at('eof')) break;
        if (atIdent('exterior')) {
          next();
          stmt.exterior = expectStringOrIdent('exterior preset') ?? undefined;
        } else if (atIdent('name')) {
          next();
          stmt.name = expectStringOrIdent('building name') ?? undefined;
        } else if (atIdent('source')) {
          next();
          stmt.sourceId = parseSourceId();
        } else if (atIdent('meta')) {
          next();
          if (!stmt.metadata) stmt.metadata = {};
          parseMetaPairs(stmt.metadata);
        } else if (atIdent('part')) {
          const part = parseBuildingPart(id.text);
          if (part) {
            if (!stmt.parts) stmt.parts = [];
            stmt.parts.push(part);
          }
        } else {
          error('E_UNKNOWN_PROP', `Unknown building property '${peek().text}'.`);
          recoverLine();
          continue;
        }
        if (at('newline')) next();
      }
      expect('rbrace', "'}'");
    }
    return stmt;
  };

  const parseRoom = (): RoomStmt | null => {
    const kw = next();
    const id = expectStringOrIdent('room id');
    if (!id) return null;
    let name: string | undefined;
    if (at('string')) name = next().text;

    let placement: RoomStmt['placement'] | null = null;
    let objectKind: string | undefined;
    let wallThickness: Expr | undefined;
    let wallHeight: Expr | undefined;
    let ceilingHeight: Expr | undefined;
    let material: string | undefined;
    let color: string | undefined;
    let category: string | undefined;
    let separatedBy: 'wall' | 'boundary' | undefined;
    const openSides: Side[] = [];
    let independent = false;
    let spans: string[] | undefined;
    let ambience: { preset: string; level?: Expr } | undefined;

    while (!atStmtEnd()) {
      const tok = peek();
      if (tok.kind === 'ident' && tok.text === 'at') {
        next();
        const pt = parsePoint();
        if (!pt) return null;
        if (atIdent('size')) next();
        const sz = parseSize();
        if (!sz) return null;
        placement = { mode: 'at', at: pt, width: sz.width, depth: sz.depth };
      } else if (tok.kind === 'ident' && tok.text === 'grid') {
        next();
        expect('lparen', "'('");
        const x0 = parseExpr();
        expect('dotdot', "'..'");
        const x1 = parseExpr();
        expect('comma', "','");
        const y0 = parseExpr();
        expect('dotdot', "'..'");
        const y1 = parseExpr();
        expect('rparen', "')'");
        if (!x0 || !x1 || !y0 || !y1) return null;
        placement = { mode: 'grid', x0, x1, y0, y1 };
      } else if (tok.kind === 'ident' && RELATIONS.has(tok.text)) {
        const relation = next().text as Relation;
        if (at('lbracket')) {
          // Span syntax: `above [r1, r2] depth 3m` or `above [r1..r2] depth 3m`
          next();
          const refs: string[] = [];
          while (!at('rbracket') && !at('eof')) {
            const refId = expectStringOrIdent('room id');
            if (refId) refs.push(refId);
            if (at('comma') || at('dotdot')) next();
            else break;
          }
          expect('rbracket', "']'");
          let gap: Expr | undefined;
          let extent: Expr | null = null;
          while (atIdent('gap') || atIdent('depth') || atIdent('width') || atIdent('size')) {
            if (atIdent('gap')) {
              next();
              gap = parseExpr() ?? undefined;
            } else {
              next();
              extent = parseExpr();
            }
          }
          if (!refs.length || !extent) {
            error('E_SYNTAX', `Span clause '${relation} [...]' requires 'depth <len>' or 'width <len>'.`, tok);
            return null;
          }
          placement = { mode: 'span', relation, refs, extent, gap };
        } else {
          const ref = expectStringOrIdent('reference room id');
          if (!ref) return null;
          let align: Align = 'start';
          let gap: Expr | undefined;
          while (atIdent('align') || atIdent('gap')) {
            if (atIdent('align')) {
              next();
              const a = expectIdent('start, center, or end');
              if (a && (a.text === 'start' || a.text === 'center' || a.text === 'end')) align = a.text;
              else if (a) error('E_INVALID_VALUE', `Invalid align '${a.text}'. Use start, center, or end.`, a);
            } else if (atIdent('gap')) {
              next();
              gap = parseExpr() ?? undefined;
            }
          }
          if (atIdent('size')) next();
          const sz = parseSize();
          if (!sz) return null;
          placement = { mode: 'relative', relation, ref, align, gap, width: sz.width, depth: sz.depth };
        }
      } else if (tok.kind === 'ident' && tok.text === 'enclose') {
        next();
        const pt = parsePoint();
        if (!pt) return null;
        placement = { mode: 'enclose', point: pt };
      } else if (tok.kind === 'ident' && tok.text === 'polygon') {
        next();
        const points: PointExpr[] = [];
        while (at('lparen')) {
          const pt = parsePoint();
          if (!pt) return null;
          points.push(pt);
        }
        if (points.length < 3) {
          error('E_POLYGON', 'A room polygon requires at least 3 points.', tok);
          return null;
        }
        placement = { mode: 'polygon', points };
      } else if (atIdent('kind')) {
        next();
        objectKind = expectIdent('object kind')?.text;
      } else if (atIdent('wall') || atIdent('wall-thickness') || atIdent('thickness')) {
        next();
        wallThickness = parseExpr() ?? undefined;
      } else if (atIdent('height')) {
        next();
        wallHeight = parseExpr() ?? undefined;
      } else if (atIdent('ceiling')) {
        next();
        ceilingHeight = parseExpr() ?? undefined;
      } else if (atIdent('material')) {
        next();
        material = expectStringOrIdent('material') ?? undefined;
      } else if (atIdent('color')) {
        next();
        color = expectStringOrIdent('color') ?? undefined;
      } else if (atIdent('category')) {
        next();
        category = expectStringOrIdent('category') ?? undefined;
      } else if (atIdent('separated-by')) {
        next();
        const sep = expectIdent('wall or boundary');
        if (sep && (sep.text === 'wall' || sep.text === 'boundary')) separatedBy = sep.text;
        else if (sep) error('E_INVALID_VALUE', `Expected 'wall' or 'boundary', got '${sep.text}'.`, sep);
      } else if (atIdent('open')) {
        next();
        const sides = parseIdentList();
        for (const s of sides) {
          if (SIDES.has(s)) openSides.push(s as Side);
          else error('E_INVALID_SIDE', `Invalid side '${s}'. Use north, south, east, or west.`);
        }
      } else if (atIdent('independent')) {
        next();
        independent = true;
      } else if (atIdent('spans')) {
        next();
        spans = parseIdentList();
      } else if (atIdent('ambience')) {
        next();
        const preset = expectStringOrIdent('ambience preset');
        let level: Expr | undefined;
        if (at('number')) level = parseExpr() ?? undefined;
        if (preset) ambience = { preset, level };
      } else {
        error('E_UNKNOWN_PROP', `Unknown room clause '${tok.text}'.`, tok);
        recoverLine();
        break;
      }
    }

    if (!placement) {
      error('E_MISSING_PLACEMENT', `Room '${id}' needs 'at (x,y) size WxD', a relative clause, or 'polygon ...'.`, kw);
      return null;
    }

    return {
      kind: 'room',
      id,
      name,
      objectKind,
      placement,
      wallThickness,
      wallHeight,
      ceilingHeight,
      material,
      color,
      category,
      separatedBy,
      openSides,
      independent: independent || undefined,
      ...(spans?.length ? { spans } : {}),
      ambience,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseLinear = (kind: 'wall' | 'fence' | 'boundary'): LinearStmt | null => {
    const kw = next();
    let id: string | undefined;
    if (
      (at('ident') && !['close', 'thickness', 'height', 'material', 'color', 'arc'].includes(peek().text)) ||
      at('string')
    ) {
      id = next().text;
    }
    let around: string | undefined;
    if (kind === 'wall' && id && atIdent('around')) {
      next();
      around = expectStringOrIdent('room id') ?? undefined;
    }
    const steps: LinearStep[] = [];
    let closed = false;
    let thickness: Expr | undefined;
    let height: Expr | undefined;
    let material: string | undefined;
    let color: string | undefined;

    const parseArcClause = (): LinearStep | null => {
      const arcTok = next();
      const to = parsePoint();
      if (!to) return null;
      let radius: Expr | null = null;
      let cw = false;
      let major = false;
      let segments: Expr | undefined;
      while (
        atIdent('radius') ||
        atIdent('r') ||
        atIdent('cw') ||
        atIdent('ccw') ||
        atIdent('major') ||
        atIdent('minor') ||
        atIdent('segments')
      ) {
        if (atIdent('radius') || atIdent('r')) {
          next();
          radius = parseExpr();
        } else if (atIdent('cw')) {
          next();
          cw = true;
        } else if (atIdent('ccw')) {
          next();
          cw = false;
        } else if (atIdent('major')) {
          next();
          major = true;
        } else if (atIdent('minor')) {
          next();
          major = false;
        } else if (atIdent('segments')) {
          next();
          segments = parseExpr() ?? undefined;
        }
      }
      if (!radius) {
        error('E_SYNTAX', "arc clause requires 'radius <len>'.", arcTok);
        return null;
      }
      if (kind === 'fence') {
        error('E_UNSUPPORTED_ARC', 'Fences do not support curved arc segments; use wall instead.', arcTok);
        return null;
      }
      return { kind: 'arc', to, radius, cw, major, segments };
    };

    const parseInlineProps = () => {
      while (!atStmtEnd() && !at('lbrace')) {
        if (at('lparen')) {
          const pt = parsePoint();
          if (pt) steps.push({ kind: 'point', pt });
        } else if (atIdent('arc')) {
          const step = parseArcClause();
          if (step) steps.push(step);
        } else if (atIdent('close')) {
          next();
          closed = true;
        } else if (atIdent('thickness')) {
          next();
          thickness = parseExpr() ?? undefined;
        } else if (atIdent('height')) {
          next();
          height = parseExpr() ?? undefined;
        } else if (atIdent('material')) {
          next();
          material = expectStringOrIdent('material')?.toLowerCase();
        } else if (atIdent('color')) {
          next();
          color = expectStringOrIdent('color') ?? undefined;
        } else {
          error('E_UNKNOWN_PROP', `Unknown ${kind} property '${peek().text}'.`);
          recoverLine();
          break;
        }
      }
    };

    parseInlineProps();
    if (at('lbrace')) {
      next();
      while (!at('rbrace') && !at('eof')) {
        skipNewlines();
        if (at('rbrace') || at('eof')) break;
        if (at('lparen')) {
          const pt = parsePoint();
          if (pt) steps.push({ kind: 'point', pt });
        } else if (atIdent('arc')) {
          const step = parseArcClause();
          if (step) steps.push(step);
        } else if (atIdent('close')) {
          next();
          closed = true;
        } else {
          error(
            'E_SYNTAX',
            `Expected point '(x, y)', 'arc ...', or 'close' inside ${kind} block, got '${peek().text}'.`,
          );
          recoverLine();
        }
      }
      expect('rbrace', "'}'");
    }

    if (around && (steps.length || closed)) {
      error('E_POLYLINE', 'A wall around a room already follows its closed outline.', kw);
      return null;
    }
    if (!around && steps.length < 2) {
      error('E_POLYLINE', `A ${kind} requires at least 2 points.`, kw);
      return null;
    }
    return { kind, id, around, steps, closed, thickness, height, material, color, line: kw.line, column: kw.column };
  };

  const parseOpening = (kind: 'door' | 'window' | 'gate'): OpeningStmt | null => {
    const kw = next();
    let id: string | undefined;
    let name: string | undefined;
    if (
      (at('ident') && peek().text !== 'on' && peek().text !== 'between') ||
      (at('string') && peek(1).kind === 'string') ||
      (at('string') && (peek(1).text === 'on' || peek(1).text === 'between'))
    ) {
      id = next().text;
    }
    if (at('string')) name = next().text;

    let host: OpeningStmt['host'] | null = null;
    let offset: Expr | null = null;
    let width: Expr | undefined;
    let height: Expr | undefined;
    let sill: Expr | undefined;
    let bay: Expr | undefined;
    let minEdge: Expr | undefined;
    let margin: Expr | undefined;
    let color: string | undefined;
    let doorType: OpeningStmt['doorType'];
    let doorHinge: OpeningStmt['doorHinge'];
    let doorSwing: OpeningStmt['doorSwing'];
    let wheelchair: OpeningStmt['wheelchair'];
    let access: string | undefined;

    while (!atStmtEnd()) {
      if (atIdent('on')) {
        next();
        const first = expectStringOrIdent('room or wall id');
        if (!first) return null;
        if (at('dot')) {
          next();
          const side = expectIdent('side (north, south, east, west)');
          if (!side) return null;
          if (!SIDES.has(side.text)) {
            error('E_INVALID_SIDE', `Invalid side '${side.text}'. Use north, south, east, or west.`, side);
            return null;
          }
          host = { room: first, side: side.text as Side };
        } else {
          host = { wall: first };
        }
      } else if (atIdent('between')) {
        next();
        const a = expectStringOrIdent('first room id');
        if (!a) return null;
        if (atIdent('and') || at('comma')) next();
        const b = expectStringOrIdent('second room id');
        if (!b) return null;
        host = { between: [a, b] };
      } else if (atIdent('at')) {
        next();
        offset = parseExpr();
        if (!offset) return null;
      } else if (atIdent('width')) {
        next();
        width = parseExpr() ?? undefined;
      } else if (atIdent('height')) {
        next();
        height = parseExpr() ?? undefined;
      } else if (atIdent('sill')) {
        next();
        sill = parseExpr() ?? undefined;
      } else if (atIdent('bay')) {
        next();
        bay = parseExpr() ?? undefined;
      } else if (atIdent('min-edge')) {
        next();
        minEdge = parseExpr() ?? undefined;
      } else if (atIdent('margin')) {
        next();
        margin = parseExpr() ?? undefined;
      } else if (atIdent('color')) {
        next();
        color = expectStringOrIdent('hex color') ?? undefined;
      } else if (atIdent('type')) {
        next();
        const t = expectIdent('hinged, sliding, double, storefront, revolving, arch, or vestibule');
        if (
          t &&
          (t.text === 'hinged' ||
            t.text === 'sliding' ||
            t.text === 'double' ||
            t.text === 'storefront' ||
            t.text === 'revolving' ||
            t.text === 'arch' ||
            t.text === 'vestibule')
        )
          doorType = t.text;
        else if (t) error('E_INVALID_VALUE', `Invalid door type '${t.text}'.`, t);
      } else if (atIdent('hinge')) {
        next();
        const h = expectIdent('left or right');
        if (h && (h.text === 'left' || h.text === 'right')) doorHinge = h.text;
        else if (h) error('E_INVALID_VALUE', `Invalid door hinge '${h.text}'.`, h);
      } else if (atIdent('swing')) {
        next();
        if (atIdent('into')) {
          next();
          const targetRoom = expectStringOrIdent('room id');
          if (targetRoom) doorSwing = { into: targetRoom };
        } else if (at('minus') || at('plus') || at('number')) {
          const sign = at('minus') ? (next(), -1) : at('plus') ? (next(), 1) : 1;
          const n = expect('number', '1 or -1');
          const v = (n?.value ?? 1) * sign;
          if (v === 1 || v === -1) doorSwing = v;
          else error('E_INVALID_VALUE', `Door swing must be in, out, left, right, 1, -1, or 'into <room>'.`);
        } else {
          const s = expectIdent('in, out, left, right, or into');
          if (s && (s.text === 'in' || s.text === 'out' || s.text === 'left' || s.text === 'right')) {
            doorSwing = s.text;
          } else if (s) {
            error('E_INVALID_VALUE', `Invalid door swing '${s.text}'.`, s);
          }
        }
      } else if (atIdent('wheelchair')) {
        next();
        const w = expectIdent('yes, limited, or no');
        if (w && (w.text === 'yes' || w.text === 'limited' || w.text === 'no')) {
          wheelchair = w.text;
        } else if (w) {
          error('E_INVALID_VALUE', `wheelchair must be yes, limited, or no, got '${w.text}'.`, w);
        }
      } else if (atIdent('access')) {
        next();
        access = expectStringOrIdent('access level') ?? undefined;
      } else {
        error('E_UNKNOWN_PROP', `Unknown ${kind} clause '${peek().text}'.`);
        recoverLine();
        break;
      }
    }

    if (!host) {
      error('E_MISSING_HOST', `${kind} must specify 'on <room>.<side>' or 'on <wallId>'.`, kw);
      return null;
    }
    if (minEdge && (kind !== 'window' || !bay || !('wall' in host))) {
      error('E_SYNTAX', 'min-edge requires bay windows on a named wall.', kw);
      return null;
    }
    if (!offset) {
      offset = { kind: 'number', value: 50, unit: '%', line: kw.line, column: kw.column };
    }
    return {
      kind,
      id,
      name,
      host,
      offset,
      width,
      height,
      sill,
      bay,
      minEdge,
      margin,
      color,
      doorType,
      doorHinge,
      doorSwing,
      ...(wheelchair ? { wheelchair } : {}),
      ...(access ? { access } : {}),
      line: kw.line,
      column: kw.column,
    };
  };

  const parseRoomAnchor = (): RoomAnchor | null => {
    const room = expectStringOrIdent('room id');
    if (!room) return null;
    const anchor: RoomAnchor = { room };
    while (atIdent('against') || atIdent('at') || atIdent('margin')) {
      if (atIdent('against')) {
        next();
        const sideTok = expectIdent('north, south, east, or west');
        if (sideTok) {
          const cleaned = sideTok.text.replace(/-wall$/, '');
          if (SIDES.has(cleaned)) anchor.against = cleaned as Side;
          else
            error('E_INVALID_SIDE', `Invalid wall side '${sideTok.text}'. Use north, south, east, or west.`, sideTok);
        }
      } else if (atIdent('at')) {
        next();
        if (atIdent('center') || atIdent('centre')) {
          next();
          anchor.at = 'center';
        } else {
          anchor.at = parseExpr() ?? undefined;
        }
      } else if (atIdent('margin')) {
        next();
        anchor.margin = parseExpr() ?? undefined;
      }
    }
    return anchor;
  };

  const parsePassageOpening = (): PassageOpeningStmt | null => {
    const kw = next();
    if (atIdent('between')) next();
    const a = expectStringOrIdent('first room id');
    if (!a) return null;
    if (atIdent('and') || at('comma')) next();
    const b = expectStringOrIdent('second room id');
    if (!b) return null;
    let offset: Expr | undefined;
    let width: Expr | undefined;
    while (!atStmtEnd()) {
      if (atIdent('at')) {
        next();
        offset = parseExpr() ?? undefined;
      } else if (atIdent('width')) {
        next();
        width = parseExpr() ?? undefined;
      } else {
        error('E_UNKNOWN_PROP', `Unknown opening clause '${peek().text}'.`);
        recoverLine();
        break;
      }
    }
    return { kind: 'passage', a, b, offset, width, line: kw.line, column: kw.column };
  };

  const parseGrid = (): GridStmt | null => {
    const kw = next();
    const parseAxis = (): Expr[] => {
      const vals: Expr[] = [];
      expect('lbracket', "'['");
      while (!at('rbracket') && !at('eof')) {
        skipNewlines();
        const e = parseExpr();
        if (e) vals.push(e);
        if (at('comma')) next();
        else break;
      }
      expect('rbracket', "']'");
      return vals;
    };
    let x: Expr[] | undefined;
    let y: Expr[] | undefined;
    while (!atStmtEnd()) {
      if (atIdent('x')) {
        next();
        x = parseAxis();
      } else if (atIdent('y')) {
        next();
        y = parseAxis();
      } else {
        error('E_UNKNOWN_PROP', `Unknown grid axis '${peek().text}'. Use 'x [...]' and/or 'y [...]'.`);
        recoverLine();
        break;
      }
    }
    if (!x && !y) {
      error('E_SYNTAX', "grid requires 'x [...]' and/or 'y [...]'.", kw);
      return null;
    }
    return { kind: 'grid', x, y, line: kw.line, column: kw.column };
  };

  const parseVertical = (kind: 'stair' | 'elevator'): VerticalStmt | null => {
    const kw = next();
    let id: string | undefined;
    let name: string | undefined;
    if (
      at('ident') &&
      !['at', 'in', 'size', 'model', 'serves', 'doors', 'rotation', 'travel', 'well'].includes(peek().text)
    ) {
      id = next().text;
    }
    if (at('string')) name = next().text;

    let atPt: PointExpr | undefined;
    let anchor: RoomAnchor | undefined;
    let width: Expr | undefined;
    let depth: Expr | undefined;
    let rotation: Expr | undefined;
    let stairModel: string | undefined;
    let travel: 'up' | 'down' | undefined;
    let wellGroup: string | undefined;
    let doorSides: string[] | undefined;
    let serves: string[] | undefined;

    while (!atStmtEnd()) {
      if (atIdent('at')) {
        next();
        atPt = parsePoint() ?? undefined;
        if (!atPt) return null;
      } else if (atIdent('in')) {
        next();
        anchor = parseRoomAnchor() ?? undefined;
        if (!anchor) return null;
      } else if (atIdent('size')) {
        next();
        const sz = parseSize();
        if (!sz) return null;
        width = sz.width;
        depth = sz.depth;
      } else if (atIdent('rotation')) {
        next();
        rotation = parseExpr() ?? undefined;
      } else if (atIdent('model')) {
        next();
        stairModel = expectStringOrIdent('stair model') ?? undefined;
      } else if (atIdent('travel')) {
        next();
        const t = expectIdent('up or down');
        if (t && (t.text === 'up' || t.text === 'down')) travel = t.text;
        else if (t) error('E_INVALID_VALUE', `Travel must be 'up' or 'down', got '${t.text}'.`, t);
      } else if (atIdent('well')) {
        next();
        wellGroup = expectStringOrIdent('well group') ?? undefined;
      } else if (atIdent('doors')) {
        next();
        doorSides = parseIdentList();
      } else if (atIdent('serves')) {
        next();
        serves = parseIdentList();
      } else {
        error('E_UNKNOWN_PROP', `Unknown ${kind} clause '${peek().text}'.`);
        recoverLine();
        break;
      }
    }

    if (!atPt && !anchor) {
      error('E_MISSING_PLACEMENT', `${kind} requires 'at (x, y)' or 'in <room> ...'.`, kw);
      return null;
    }
    return {
      kind,
      id,
      name,
      at: atPt,
      anchor,
      width,
      depth,
      rotation,
      stairModel,
      travel,
      wellGroup,
      doorSides,
      serves,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseObject = (fixtureShorthand = false): ObjectStmt | null => {
    const kw = next();
    let objectKind = 'fixture';
    let defaultModel: string | undefined;
    if (fixtureShorthand) {
      const mTok = expectIdent('fixture model (e.g. sofa, bed, counter, dining, toilet, shower, sauna)');
      if (!mTok) return null;
      defaultModel = mTok.text.toLowerCase();
    } else {
      const objKindTok = expectIdent('object kind');
      if (!objKindTok) return null;
      objectKind = objKindTok.text;
    }
    let id: string | undefined;
    let name: string | undefined;
    if (
      (at('ident') &&
        !['at', 'in', 'size', 'height', 'rotation', 'model', 'material', 'color'].includes(peek().text)) ||
      (at('string') && peek(1).kind === 'string')
    ) {
      id = next().text;
    }
    if (at('string')) name = next().text;

    let atPt: PointExpr | undefined;
    let anchor: RoomAnchor | undefined;
    let width: Expr | undefined;
    let depth: Expr | undefined;
    let height: Expr | undefined;
    let baseHeight: Expr | undefined;
    let rotation: Expr | undefined;
    let model: string | undefined = defaultModel;
    let material: string | undefined;
    let color: string | undefined;
    let category: string | undefined;
    let symbol: string | undefined;
    let range: Expr | undefined;
    let fov: Expr | undefined;
    let kelvin: Expr | undefined;
    let intensity: Expr | undefined;
    let mountHeight: Expr | undefined;

    while (!atStmtEnd()) {
      if (atIdent('at')) {
        next();
        atPt = parsePoint() ?? undefined;
        if (!atPt) return null;
      } else if (atIdent('in')) {
        next();
        anchor = parseRoomAnchor() ?? undefined;
        if (!anchor) return null;
      } else if (atIdent('size')) {
        next();
        const sz = parseSize();
        if (!sz) return null;
        width = sz.width;
        depth = sz.depth;
      } else if (atIdent('height')) {
        next();
        height = parseExpr() ?? undefined;
      } else if (atIdent('base')) {
        next();
        baseHeight = parseExpr() ?? undefined;
      } else if (atIdent('rotation')) {
        next();
        rotation = parseExpr() ?? undefined;
      } else if (atIdent('model')) {
        next();
        model = expectStringOrIdent('model kind') ?? undefined;
      } else if (atIdent('material')) {
        next();
        material = expectStringOrIdent('material')?.toLowerCase();
      } else if (atIdent('color')) {
        next();
        color = expectStringOrIdent('color') ?? undefined;
      } else if (atIdent('category')) {
        next();
        category = expectStringOrIdent('category') ?? undefined;
      } else if (atIdent('symbol')) {
        next();
        symbol = expectStringOrIdent('symbol') ?? undefined;
      } else if (atIdent('range')) {
        next();
        range = parseExpr() ?? undefined;
      } else if (atIdent('fov')) {
        next();
        fov = parseExpr() ?? undefined;
      } else if (atIdent('kelvin')) {
        next();
        kelvin = parseExpr() ?? undefined;
      } else if (atIdent('intensity')) {
        next();
        intensity = parseExpr() ?? undefined;
      } else if (atIdent('mount')) {
        next();
        mountHeight = parseExpr() ?? undefined;
      } else {
        error('E_UNKNOWN_PROP', `Unknown object clause '${peek().text}'.`);
        recoverLine();
        break;
      }
    }

    if (!atPt && !anchor) {
      error('E_MISSING_PLACEMENT', `Object '${objectKind}' requires 'at (x, y)' or 'in <room> ...'.`, kw);
      return null;
    }

    return {
      kind: 'object',
      objectKind,
      id,
      name,
      at: atPt,
      anchor,
      width,
      depth,
      height,
      baseHeight,
      rotation,
      model,
      material,
      color,
      category,
      symbol,
      range,
      fov,
      kelvin,
      intensity,
      mountHeight,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseSlope = (): SlopeStmt | null => {
    const kw = next();
    if (atIdent('on')) next();
    const room = expectIdent('room id');
    if (!room) return null;
    if (!atIdent('from')) {
      error('E_SYNTAX', "Expected 'from (x, y) <high> to (x, y) <low>'.");
      return null;
    }
    next();
    const from = parsePoint();
    const high = parseExpr();
    if (!atIdent('to')) {
      error('E_SYNTAX', "Expected 'to (x, y) <low>'.");
      return null;
    }
    next();
    const to = parsePoint();
    const low = parseExpr();
    if (!from || !high || !to || !low) return null;
    return { kind: 'slope', room: room.text, from, high, to, low, line: kw.line, column: kw.column };
  };

  const parseHole = (): HoleStmt | null => {
    const kw = next();
    if (atIdent('in')) next();
    const room = expectStringOrIdent('room id');
    if (!room) return null;
    if (atIdent('at')) {
      next();
      const pt = parsePoint();
      if (atIdent('size')) next();
      const sz = parseSize();
      if (!pt || !sz) return null;
      return {
        kind: 'hole',
        room,
        shape: { mode: 'rect', at: pt, width: sz.width, depth: sz.depth },
        line: kw.line,
        column: kw.column,
      };
    }
    if (atIdent('polygon')) {
      next();
      const points: PointExpr[] = [];
      while (at('lparen')) {
        const pt = parsePoint();
        if (pt) points.push(pt);
      }
      if (points.length < 3) {
        error('E_POLYGON', 'A hole polygon requires at least 3 points.', kw);
        return null;
      }
      return { kind: 'hole', room, shape: { mode: 'polygon', points }, line: kw.line, column: kw.column };
    }
    error('E_SYNTAX', "Expected 'at (x,y) size WxD' or 'polygon (...)' for hole.");
    return null;
  };

  const parseBlock = <T>(parseBodyItem: () => T | null): T[] => {
    const body: T[] = [];
    if (!expect('lbrace', "'{'")) return body;
    while (!at('rbrace') && !at('eof')) {
      skipNewlines();
      if (at('rbrace') || at('eof')) break;
      const before = pos;
      const item = parseBodyItem();
      if (item) body.push(item);
      if (pos === before) recoverLine();
      if (at('newline')) next();
    }
    expect('rbrace', "'}'");
    return body;
  };

  const parseIf = <T>(parseBodyItem: () => T | null): IfStmt<T> | null => {
    const kw = next();
    const left = parseExpr();
    if (!left) return null;
    const opTok = peek();
    const opMap: Partial<Record<TokenKind, CondExpr['op']>> = {
      eqeq: '==',
      neq: '!=',
      lt: '<',
      lte: '<=',
      gt: '>',
      gte: '>=',
    };
    const op = opMap[opTok.kind];
    if (!op) {
      error(
        'E_SYNTAX',
        `Expected comparison operator (==, !=, <, <=, >, >=), got '${opTok.text || opTok.kind}'.`,
        opTok,
      );
      return null;
    }
    next();
    const right = parseExpr();
    if (!right) return null;
    const thenBody = parseBlock(parseBodyItem);
    let elseBody: T[] = [];
    if (atIdent('else')) {
      next();
      elseBody = parseBlock(parseBodyItem);
    }
    return {
      kind: 'if',
      cond: { op, left, right, line: opTok.line, column: opTok.column },
      thenBody,
      elseBody,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseTemplate = (): TemplateStmt | null => {
    const kw = next();
    const name = expectIdent('template name');
    if (!name) return null;
    const params: string[] = [];
    if (at('lparen')) {
      next();
      while (!at('rparen') && !at('eof')) {
        const p = expectIdent('parameter name');
        if (p) params.push(p.text);
        if (at('comma')) next();
        else break;
      }
      expect('rparen', "')'");
    }
    const body = parseBlock(parseFloorItem);
    return { kind: 'template', name: name.text, params, body, line: kw.line, column: kw.column };
  };

  const parseUse = (): UseStmt | null => {
    const kw = next();
    const name = expectIdent('template name');
    if (!name) return null;
    const args: Expr[] = [];
    if (at('lparen')) {
      next();
      while (!at('rparen') && !at('eof')) {
        const e = parseExpr();
        if (e) args.push(e);
        if (at('comma')) next();
        else break;
      }
      expect('rparen', "')'");
    }
    return { kind: 'use', name: name.text, args, line: kw.line, column: kw.column };
  };

  const parsePointLoop = (): PointLoop | null => {
    const kw = next();
    const index = expectIdent('point index');
    expect('comma', "','");
    const x = expectIdent('x variable');
    expect('comma', "','");
    const y = expectIdent('y variable');
    if (!index || !x || !y) return null;
    if (new Set([index.text, x.text, y.text]).size !== 3)
      error('E_SYNTAX', 'Point loop variables must be distinct.', kw);
    if (!atIdent('in')) {
      error('E_SYNTAX', "Expected 'in' before point list.");
      return null;
    }
    next();
    const points: PointExpr[] = [];
    while (at('lparen')) {
      const point = parsePoint();
      if (!point) return null;
      points.push(point);
    }
    if (!points.length) error('E_SYNTAX', 'Expected at least one (x, y) point.', kw);
    if (points.length > 500) error('E_LOOP_LIMIT', 'Point loop exceeds maximum 500 iterations.', kw);
    const body = parseBlock(parseFloorItem);
    return { kind: 'points', index: index.text, x: x.text, y: y.text, points, body, line: kw.line, column: kw.column };
  };

  const parseFloorItem = (): FloorItem | null => {
    const tok = peek();
    if (tok.kind !== 'ident') {
      error('E_SYNTAX', `Unexpected token '${tok.text || tok.kind}' inside floor block.`, tok);
      recoverLine();
      return null;
    }
    switch (tok.text) {
      case 'let':
        return parseLet();
      case 'grid':
        return parseGrid();
      case 'for':
        return peek(2).kind === 'comma' ? parsePointLoop() : parseFor(parseFloorItem);
      case 'if':
        return parseIf(parseFloorItem);
      case 'use':
        return parseUse();
      case 'room':
        return parseRoom();
      case 'wall':
        return parseLinear('wall');
      case 'fence':
        return parseLinear('fence');
      case 'boundary':
        return parseLinear('boundary');
      case 'opening':
        return parsePassageOpening();
      case 'door':
        return parseOpening('door');
      case 'window':
      case 'windows':
        return parseOpening('window');
      case 'gate':
        return parseOpening('gate');
      case 'stair':
      case 'stairs':
        return parseVertical('stair');
      case 'elevator':
      case 'lift':
        return parseVertical('elevator');
      case 'fixture':
        return parseObject(true);
      case 'object':
        return parseObject(false);
      case 'slope':
        return parseSlope();
      case 'hole':
        return parseHole();
      default:
        error('E_UNKNOWN_STMT', `Unknown floor statement '${tok.text}'.`, tok);
        recoverLine();
        return null;
    }
  };

  const parseFloor = (isSite: boolean): FloorStmt | null => {
    const kw = next();
    let id: string | null = null;
    let name: string | undefined;
    if (!isSite) {
      const idStr = expectStringOrIdent('floor id');
      if (!idStr) return null;
      id = idStr;
      if (at('string')) name = next().text;
    }
    let building: string | undefined;
    let extendsFloor: string | undefined;
    let elevation: Expr | undefined;
    let height: Expr | undefined;
    let mezzanine = false;
    let code: string | undefined;
    let light: FloorStmt['light'];
    let ambience: FloorStmt['ambience'];

    while (!at('lbrace') && !atStmtEnd()) {
      if (atIdent('building')) {
        next();
        building = expectIdent('building id')?.text;
      } else if (atIdent('extends') || atIdent('like')) {
        next();
        extendsFloor = expectIdent('base floor id')?.text;
      } else if (atIdent('elevation')) {
        next();
        elevation = parseExpr() ?? undefined;
      } else if (atIdent('height')) {
        next();
        height = parseExpr() ?? undefined;
      } else if (atIdent('mezzanine')) {
        next();
        mezzanine = true;
      } else if (atIdent('code')) {
        next();
        code = expectStringOrIdent('floor code') ?? undefined;
      } else if (atIdent('light')) {
        next();
        const kelvin = parseExpr();
        const level = parseExpr();
        let tint: string | undefined;
        if (atIdent('tint')) {
          next();
          tint = expectStringOrIdent('tint color') ?? undefined;
        }
        if (kelvin && level) light = { kelvin, level, tint };
      } else if (atIdent('ambience')) {
        next();
        const preset = expectStringOrIdent('ambience preset');
        let level: Expr | undefined;
        if (at('number')) level = parseExpr() ?? undefined;
        if (preset) ambience = { preset, level };
      } else {
        error('E_UNKNOWN_PROP', `Unknown floor property '${peek().text}'.`);
        recoverLine();
        break;
      }
    }

    const body: FloorItem[] = [];
    if (at('lbrace')) {
      next();
      while (!at('rbrace') && !at('eof')) {
        skipNewlines();
        if (at('rbrace') || at('eof')) break;
        const item = parseFloorItem();
        if (item) body.push(item);
        if (at('newline')) next();
      }
      expect('rbrace', "'}'");
    }
    return {
      kind: 'floor',
      id,
      name,
      extendsFloor,
      building,
      elevation,
      height,
      mezzanine: mezzanine || undefined,
      code,
      light,
      ambience,
      body,
      line: kw.line,
      column: kw.column,
    };
  };

  const parseZone = (): ZoneStmt | null => {
    const kw = next();
    const id = expectIdent('zone id');
    if (!id) return null;
    let name: string | undefined;
    if (at('string')) name = next().text;
    const spaces: string[] = [];
    const zones: string[] = [];
    let purpose: string | undefined;
    let connects: ZoneStmt['connects'];

    while (!atStmtEnd()) {
      if (atIdent('spaces')) {
        next();
        spaces.push(...parseIdentList());
      } else if (atIdent('zones')) {
        next();
        zones.push(...parseIdentList());
      } else if (atIdent('purpose')) {
        next();
        purpose = expectStringOrIdent('purpose') ?? undefined;
      } else if (atIdent('connects')) {
        next();
        const c = expectIdent('all, adjacent, up, or down');
        if (c && (c.text === 'all' || c.text === 'adjacent' || c.text === 'up' || c.text === 'down')) connects = c.text;
        else if (c) error('E_INVALID_VALUE', `Invalid connects value '${c.text}'.`, c);
      } else {
        error('E_UNKNOWN_PROP', `Unknown zone clause '${peek().text}'.`);
        recoverLine();
        break;
      }
    }

    return { kind: 'zone', id: id.text, name, spaces, zones, purpose, connects, line: kw.line, column: kw.column };
  };

  const parsePortal = (): PortalStmt | null => {
    const kw = next();
    let id: string | undefined;
    let name: string | undefined;
    // Distinguish `portal p1 "Main" a <-> b` from `portal a <-> b`
    if (at('ident') && peek(1).kind !== 'biarrow' && peek(1).kind !== 'arrow') {
      id = next().text;
      if (at('string')) name = next().text;
    } else if (at('string')) {
      name = next().text;
    }
    const a = expectIdent('first space id');
    if (!a) return null;
    let directed = false;
    if (at('biarrow')) {
      next();
    } else if (at('arrow')) {
      next();
      directed = true;
    } else {
      error('E_SYNTAX', "Expected '<->' or '->' in portal declaration.");
      return null;
    }
    const b = expectIdent('second space id');
    if (!b) return null;

    let via: string | undefined;
    let attests: PortalStmt['attests'];
    while (!atStmtEnd()) {
      if (atIdent('via')) {
        next();
        via = expectIdent('opening id')?.text;
      } else if (atIdent('attests')) {
        next();
        const v = expectIdent('confirmed, assumed, or none');
        if (v && (v.text === 'confirmed' || v.text === 'assumed' || v.text === 'none')) attests = v.text;
        else if (v) error('E_INVALID_VALUE', `Invalid attests '${v.text}'.`, v);
      } else {
        error('E_UNKNOWN_PROP', `Unknown portal clause '${peek().text}'.`);
        recoverLine();
        break;
      }
    }
    return { kind: 'portal', id, name, a: a.text, b: b.text, directed, via, attests, line: kw.line, column: kw.column };
  };

  const parseFor = <T>(parseBodyItem: () => T | null): ForStmt<T> | null => {
    const kw = next();
    const variable = expectIdent('loop variable');
    if (!variable) return null;
    if (!atIdent('in')) {
      error('E_SYNTAX', "Expected 'in' in for loop.");
      return null;
    }
    next();
    const from = parseExpr();
    if (!from) return null;
    expect('dotdot', "'..'");
    const to = parseExpr();
    if (!to) return null;
    if (!expect('lbrace', "'{'")) return null;
    const body: T[] = [];
    while (!at('rbrace') && !at('eof')) {
      skipNewlines();
      if (at('rbrace') || at('eof')) break;
      const item = parseBodyItem();
      if (item) body.push(item);
      if (at('newline')) next();
    }
    expect('rbrace', "'}'");
    return { kind: 'for', variable: variable.text, from, to, body, line: kw.line, column: kw.column };
  };

  const parseExpect = (): ExpectStmt | null => {
    const kw = next();
    if (atIdent('all-reachable')) {
      next();
      return { kind: 'expect', check: { kind: 'all-reachable' }, line: kw.line, column: kw.column };
    }
    if (atIdent('lint-clean')) {
      next();
      let profile: 'standard' | 'residential' | undefined;
      if (atIdent('profile')) {
        next();
        const p = expectIdent('standard or residential');
        if (p && (p.text === 'standard' || p.text === 'residential')) profile = p.text;
        else if (p) error('E_INVALID_VALUE', `Unknown lint profile '${p.text}'.`, p);
      }
      return { kind: 'expect', check: { kind: 'lint-clean', profile }, line: kw.line, column: kw.column };
    }
    if (atIdent('connected')) {
      next();
      let a = expectStringOrIdent('first room id');
      if (!a) return null;
      if (at('dot')) {
        next();
        const sub = expectStringOrIdent('room id');
        if (!sub) return null;
        a = `${a}.${sub}`;
      }
      if (atIdent('and') || at('comma')) next();
      let b = expectStringOrIdent('second room id');
      if (!b) return null;
      if (at('dot')) {
        next();
        const sub = expectStringOrIdent('room id');
        if (!sub) return null;
        b = `${b}.${sub}`;
      }
      return { kind: 'expect', check: { kind: 'connected', a, b }, line: kw.line, column: kw.column };
    }
    let target = expectStringOrIdent('room id or total');
    if (!target) return null;
    if (!expect('dot', "'.'")) return null;
    let propTok = expectIdent('area, width, depth, or room id');
    if (!propTok) return null;
    if (at('dot')) {
      next();
      target = `${target}.${propTok.text}`;
      propTok = expectIdent('area, width, or depth');
    }
    if (!propTok || !['area', 'width', 'depth'].includes(propTok.text)) {
      if (propTok) error('E_INVALID_VALUE', `Expected area, width, or depth, got '${propTok.text}'.`, propTok);
      return null;
    }
    const opTok = peek();
    const opMap: Partial<Record<TokenKind, CondExpr['op']>> = {
      eqeq: '==',
      neq: '!=',
      lt: '<',
      lte: '<=',
      gt: '>',
      gte: '>=',
    };
    const op = opMap[opTok.kind];
    if (!op) {
      error(
        'E_SYNTAX',
        `Expected comparison operator (>=, <=, >, <, ==, !=), got '${opTok.text || opTok.kind}'.`,
        opTok,
      );
      return null;
    }
    next();
    const value = parseExpr();
    if (!value) return null;
    return {
      kind: 'expect',
      check: { kind: 'metric', target, prop: propTok.text as 'area' | 'width' | 'depth', op, value },
      line: kw.line,
      column: kw.column,
    };
  };

  const parseRoof = (): RoofStmt | null => {
    const kw = next();
    let building: string | undefined;
    let floor: string | undefined;
    let color: string | undefined;
    while (!at('lbrace') && !atStmtEnd()) {
      if (atIdent('on') || atIdent('building')) {
        next();
        building = expectStringOrIdent('building id') ?? undefined;
      } else if (atIdent('floor')) {
        next();
        floor = expectStringOrIdent('floor id') ?? undefined;
      } else if (atIdent('color')) {
        next();
        color = expectStringOrIdent('roof hex color') ?? undefined;
      } else {
        error('E_UNKNOWN_PROP', `Unknown roof clause '${peek().text}'.`);
        recoverLine();
        break;
      }
    }
    if (!expect('lbrace', "'{'")) return null;
    const sections: RoofSectionItem[] = [];
    while (!at('rbrace') && !at('eof')) {
      skipNewlines();
      if (at('rbrace') || at('eof')) break;
      const tok = peek();
      if (atIdent('cone') || atIdent('dome') || atIdent('onion')) {
        const radialKind = next().text as 'cone' | 'dome' | 'onion';
        let atPt: PointExpr | undefined;
        let radius: Expr | undefined;
        let shape: Extract<RoofSectionItem, { kind: 'section' }>['shape'] | undefined;
        let eave: Expr | null = null;
        let peak: Expr | null = null;
        let segments: Expr | undefined;
        let material: RoofMaterialKeyword | undefined;
        let secColor: string | undefined;
        while (!atStmtEnd()) {
          if (atIdent('polygon')) {
            next();
            const pts: PointExpr[] = [];
            while (at('lparen')) {
              const p = parsePoint();
              if (p) pts.push(p);
            }
            if (pts.length >= 3) shape = { mode: 'polygon', points: pts };
          } else if (atIdent('at')) {
            next();
            const pt = parsePoint();
            if (atIdent('size')) {
              next();
              const sz = parseSize();
              if (pt && sz) shape = { mode: 'rect', at: pt, width: sz.width, depth: sz.depth };
            } else if (pt) {
              atPt = pt;
            }
          } else if (atIdent('radius') || atIdent('r')) {
            next();
            radius = parseExpr() ?? undefined;
          } else if (atIdent('eave') || atIdent('elevation')) {
            next();
            eave = parseExpr();
          } else if (atIdent('peak')) {
            next();
            peak = parseExpr();
          } else if (atIdent('segments')) {
            next();
            segments = parseExpr() ?? undefined;
          } else if (atIdent('material')) {
            next();
            const m = expectIdent('roof material');
            if (m && ROOF_MATERIAL_SET.has(m.text)) {
              material = m.text as RoofMaterialKeyword;
            } else if (m) {
              error('E_INVALID_VALUE', `Unknown roof material '${m.text}'.`, m);
            }
          } else if (atIdent('color')) {
            next();
            secColor = expectStringOrIdent('roof section hex color') ?? undefined;
          } else {
            error('E_UNKNOWN_PROP', `Unknown roof ${radialKind} clause '${peek().text}'.`);
            recoverLine();
            break;
          }
        }
        if (((atPt && radius) || shape) && eave && peak) {
          sections.push({
            kind: radialKind,
            at: atPt,
            radius,
            shape,
            eave,
            peak,
            segments,
            material,
            color: secColor,
            line: tok.line,
            column: tok.column,
          });
        } else {
          error(
            'E_SYNTAX',
            `Roof ${radialKind} requires at (x,y) radius <len> (or polygon/at+size), eave, and peak.`,
            tok,
          );
        }
      } else if (atIdent('skillion')) {
        next();
        let shape: Extract<RoofSectionItem, { kind: 'skillion' }>['shape'] | null = null;
        let direction: Expr | undefined;
        let ridge: [PointExpr, PointExpr] | undefined;
        let eave: Expr | null = null;
        let peak: Expr | null = null;
        let material: RoofMaterialKeyword | undefined;
        let secColor: string | undefined;
        while (!atStmtEnd()) {
          if (atIdent('polygon')) {
            next();
            const pts: PointExpr[] = [];
            while (at('lparen')) {
              const p = parsePoint();
              if (p) pts.push(p);
            }
            if (pts.length >= 3) shape = { mode: 'polygon', points: pts };
          } else if (atIdent('at')) {
            next();
            const atPt = parsePoint();
            if (atIdent('size')) next();
            const sz = parseSize();
            if (atPt && sz) shape = { mode: 'rect', at: atPt, width: sz.width, depth: sz.depth };
          } else if (atIdent('direction')) {
            next();
            direction = parseExpr() ?? undefined;
          } else if (atIdent('ridge')) {
            next();
            const r0 = parsePoint();
            const r1 = parsePoint();
            if (r0 && r1) ridge = [r0, r1];
          } else if (atIdent('eave') || atIdent('elevation')) {
            next();
            eave = parseExpr();
          } else if (atIdent('peak')) {
            next();
            peak = parseExpr();
          } else if (atIdent('material')) {
            next();
            const m = expectIdent('roof material');
            if (m && ROOF_MATERIAL_SET.has(m.text)) {
              material = m.text as RoofMaterialKeyword;
            } else if (m) {
              error('E_INVALID_VALUE', `Unknown roof material '${m.text}'.`, m);
            }
          } else if (atIdent('color')) {
            next();
            secColor = expectStringOrIdent('roof section hex color') ?? undefined;
          } else {
            error('E_UNKNOWN_PROP', `Unknown roof skillion clause '${peek().text}'.`);
            recoverLine();
            break;
          }
        }
        if (shape && eave && peak) {
          sections.push({
            kind: 'skillion',
            shape,
            direction,
            ridge,
            eave,
            peak,
            material,
            color: secColor,
            line: tok.line,
            column: tok.column,
          });
        } else {
          error('E_SYNTAX', 'Roof skillion requires polygon/at+size, eave, and peak.', tok);
        }
      } else if (atIdent('section') || atIdent('deck')) {
        const isDeck = atIdent('deck');
        next();
        let shape: Extract<RoofSectionItem, { kind: 'section' }>['shape'] | null = null;
        let ridge: [PointExpr, PointExpr] | undefined;
        let eave: Expr | null = null;
        let peak: Expr | null = null;
        let material: RoofMaterialKeyword | undefined;
        let secColor: string | undefined;
        while (!atStmtEnd()) {
          if (atIdent('polygon')) {
            next();
            const pts: PointExpr[] = [];
            while (at('lparen')) {
              const p = parsePoint();
              if (p) pts.push(p);
            }
            if (pts.length >= 3) shape = { mode: 'polygon', points: pts };
          } else if (atIdent('at')) {
            next();
            const atPt = parsePoint();
            if (atIdent('size')) next();
            const sz = parseSize();
            if (atPt && sz) shape = { mode: 'rect', at: atPt, width: sz.width, depth: sz.depth };
          } else if (atIdent('apex')) {
            next();
            const ap = parsePoint();
            if (ap) ridge = [ap, ap];
          } else if (atIdent('ridge')) {
            next();
            const r0 = parsePoint();
            const r1 = parsePoint();
            if (r0 && r1) ridge = [r0, r1];
          } else if (atIdent('eave') || atIdent('elevation')) {
            next();
            eave = parseExpr();
          } else if (atIdent('peak')) {
            next();
            peak = parseExpr();
          } else if (atIdent('material')) {
            next();
            const m = expectIdent('roof material');
            if (m && ROOF_MATERIAL_SET.has(m.text)) {
              material = m.text as RoofMaterialKeyword;
            } else if (m) {
              error('E_INVALID_VALUE', `Unknown roof material '${m.text}'.`, m);
            }
          } else if (atIdent('color')) {
            next();
            secColor = expectStringOrIdent('roof section hex color') ?? undefined;
          } else {
            error('E_UNKNOWN_PROP', `Unknown roof ${isDeck ? 'deck' : 'section'} clause '${peek().text}'.`);
            recoverLine();
            break;
          }
        }
        if (isDeck && eave && !peak) peak = eave;
        if (shape && (ridge || isDeck) && eave && peak) {
          sections.push({
            kind: 'section',
            shape,
            ridge,
            eave,
            peak,
            material,
            color: secColor,
            line: tok.line,
            column: tok.column,
          });
        } else {
          error(
            'E_SYNTAX',
            isDeck
              ? 'Roof deck requires polygon/at+size and eave/elevation.'
              : 'Roof section requires polygon/at+size, apex/ridge, eave, and peak.',
            tok,
          );
        }
      } else {
        error(
          'E_SYNTAX',
          `Expected 'cone', 'dome', 'onion', 'skillion', 'section', or 'deck' inside roof block, got '${tok.text}'.`,
          tok,
        );
        recoverLine();
      }
      if (at('newline')) next();
    }
    expect('rbrace', "'}'");
    return { kind: 'roof', building, floor, color, sections, line: kw.line, column: kw.column };
  };

  const parseTopItem = (): TopItem | null => {
    const tok = peek();
    if (tok.kind !== 'ident') {
      error('E_SYNTAX', `Unexpected token '${tok.text || tok.kind}' at top level.`, tok);
      recoverLine();
      return null;
    }
    switch (tok.text) {
      case 'project':
        return parseProject();
      case 'let':
        return parseLet();
      case 'grid':
        return parseGrid();
      case 'template':
        return parseTemplate();
      case 'building':
        return parseBuilding();
      case 'part':
        return parseBuildingPart();
      case 'roof':
        return parseRoof();
      case 'floor':
        return parseFloor(false);
      case 'site':
        return parseFloor(true);
      case 'for':
        return parseFor(parseTopItem);
      case 'if':
        return parseIf(parseTopItem);
      case 'zone':
        return parseZone();
      case 'portal':
        return parsePortal();
      case 'expect':
        return parseExpect();
      default:
        error('E_UNKNOWN_STMT', `Unknown top-level statement '${tok.text}'.`, tok);
        recoverLine();
        return null;
    }
  };

  const items: TopItem[] = [];
  while (!at('eof')) {
    skipNewlines();
    if (at('eof')) break;
    const item = parseTopItem();
    if (item) items.push(item);
    if (at('newline')) next();
  }

  return { items, diagnostics };
}
