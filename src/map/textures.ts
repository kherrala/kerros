import * as THREE from 'three';
import type { MaterialKind } from '../model/types';

/** `roof` and `ceiling` are finishes with no authorable material behind them: nobody writes "this
 *  wall is made of roof". They exist because the renderer draws two surfaces the document never
 *  names — the cap over a building, and the soffit walk mode puts over the storey you are in. */
export type SurfaceFinish = MaterialKind | 'roof' | 'ceiling' | 'veneer';

// One repeat in real metres. Shared across colours, so an entire site needs only one set per finish.
// Larger tile footprints carry more varied courses/planks while macro weathering is added aperiodically
// in world space by the material shader so large walls, courtyards, and roofs never show a repeating grid.
const SCALE: Record<SurfaceFinish, [number, number]> = {
  // 6 columns × 12 courses of standard 250 × 65 mm bricks + 10 mm lime mortar (260 × 75 mm modules).
  brick: [1.56, 0.9],
  stone: [4.2, 2.2],
  plaster: [4.2, 4.2],
  timber: [3.6, 2.16],
  concrete: [4.8, 3.2],
  glass: [3.6, 3.6],
  metal: [3.6, 3.2],
  veneer: [1, 2.2],
  oak: [3.6, 2.16],
  // Four columns and six rows of 150 mm square swimming-hall / bathroom tiles.
  tile: [0.6, 0.9],
  terrazzo: [3.6, 3.6],
  grass: [4.0, 4.0],
  paving: [3.6, 3.6],
  roof: [3.6, 4.2],
  // Four 600 mm modules across, which is the grid every suspended ceiling in every office is set out
  // on. Getting this wrong is immediately obvious from underneath: the tiles are the one thing in a
  // room whose real size everybody already knows.
  ceiling: [2.4, 2.4],
  carpet: [3.6, 3.6],
  wallpaper: [1.2, 2.4],
};
const fract = (x: number) => x - Math.floor(x);
const hash = (x: number, y: number) => fract(Math.sin(x * 127.1 + y * 311.7 + 74.7) * 43758.5453);
const smooth = (x: number) => x * x * (3 - 2 * x);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

const lattices = new Map<number, Float64Array>();
function lattice(cells: number) {
  let values = lattices.get(cells);
  if (!values) {
    values = Float64Array.from({ length: cells * cells }, (_, i) => hash(i % cells, Math.floor(i / cells)));
    lattices.set(cells, values);
  }
  return values;
}

/** Periodic noise: both value and slope meet at the tile edges, including broad weathering. */
function noise(u: number, v: number, cells: number) {
  const x = u * cells,
    y = v * cells,
    ix = Math.floor(x),
    iy = Math.floor(y);
  const a = smooth(fract(x)),
    b = smooth(fract(y));
  const values = lattice(cells);
  const at = (dx: number, dy: number) => values[((iy + dy) % cells) * cells + ((ix + dx) % cells)];
  return (at(0, 0) * (1 - a) + at(1, 0) * a) * (1 - b) + (at(0, 1) * (1 - a) + at(1, 1) * a) * b;
}

const noiseBySize = new Map<number, { grain: Float64Array; weather: Float64Array; fine: Float64Array }>();
function textureNoise(size: number) {
  let cached = noiseBySize.get(size);
  if (!cached) {
    const grain = new Float64Array(size * size),
      weather = new Float64Array(size * size),
      fine = new Float64Array(size * size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x;
        const u = x / size,
          v = y / size;
        grain[i] = hash(x, y);
        // Keep tile-baked noise at mid/high frequencies; low-frequency macro weathering is computed
        // aperiodically in world space so broad blotches never repeat across large walls or courtyards.
        weather[i] = noise(u, v, 10) * 0.45 + noise(u, v, 24) * 0.35 + noise(u, v, 52) * 0.2;
        fine[i] = noise(u, v, 28) * 0.55 + noise(u, v, 72) * 0.45;
      }
    cached = { grain, weather, fine };
    noiseBySize.set(size, cached);
  }
  return cached;
}

/** Convert a periodic scalar heightfield (0..1) into a crisp tangent-space RGB normal map via Sobel filter. */
function heightToNormalData(height: Float32Array, size: number, strength: number, out: Uint8ClampedArray) {
  const wrap = (n: number) => (n + size) & (size - 1);
  for (let y = 0; y < size; y++) {
    const ym = wrap(y - 1) * size,
      y0 = y * size,
      yp = wrap(y + 1) * size;
    for (let x = 0; x < size; x++) {
      const xm = wrap(x - 1),
        xp = wrap(x + 1);
      const tl = height[ym + xm],
        t = height[ym + x],
        tr = height[ym + xp];
      const l = height[y0 + xm],
        r = height[y0 + xp];
      const bl = height[yp + xm],
        b = height[yp + x],
        br = height[yp + xp];
      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const nx = -dx,
        ny = dy,
        nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      const idx = (y0 + x) * 4;
      out[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
}

const NORMAL_STRENGTH: Record<SurfaceFinish, number> = {
  stone: 2.2,
  brick: 2.0,
  paving: 1.9,
  roof: 2.2,
  oak: 1.3,
  timber: 1.6,
  concrete: 1.2,
  glass: 0.9,
  metal: 1.4,
  terrazzo: 0.75,
  tile: 1.4,
  plaster: 0.5,
  grass: 1.5,
  carpet: 1.1,
  wallpaper: 0.45,
  veneer: 0.35,
  ceiling: 1.3,
};

/** Separate RGB albedo, tangent-space normal, and roughness maps for tactile PBR rendering. */
export function surfaceTextures(kind: SurfaceFinish) {
  // Keep 512² for fine coursed masonry (brick/stone) and 256² for broad/organic finishes that
  // already carry world-space GPU anti-tiling detail — 4× faster lazy texture generation on floor switches.
  const size = kind === 'brick' || kind === 'stone' ? 512 : 256;
  const field = textureNoise(size);
  const canvases = Array.from({ length: 3 }, () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    return canvas;
  });
  const contexts = canvases.map(c => c.getContext('2d')!);
  const images = contexts.map(c => c.createImageData(size, size));
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const idx = y * size + x;
      const u = x / size,
        v = y / size,
        grain = field.grain[idx],
        weather = field.weather[idx],
        fine = field.fine[idx];

      // Neutral RGB base (multiplies the authored surface colour) + ORM channels packed in roughnessMap:
      //   R = cavity ambient occlusion (0.55..1.0), G = PBR roughness, B = face-vs-mortar mask (1 = face, 0 = joint).
      let r = 0.96,
        g = 0.96,
        b = 0.96;
      let relief = 0.55 + (fine - 0.5) * 0.1;
      let roughness = 0.84;
      let cavityAo = 1.0;
      let faceMask = 1.0;

      if (kind === 'stone') {
        // Coursed dressed ashlar masonry (6 rows × 4/5/6 stones matching the shader's exact block grid)
        // with smooth bevelled stone faces, chisel micro-grain & recessed mortar AO.
        const rows = 6;
        const row = Math.floor(v * rows);
        const fv = fract(v * rows);
        const cols = 4 + (row % 3);
        const stagger = fract(row * 0.37);
        const cell = u * cols + stagger;
        const col = Math.floor(cell) % cols;
        const fu = fract(cell);
        const gapU = 0.015;
        const gapV = 0.024;
        const wobble = (weather - 0.5) * 0.004;
        const edgeU = Math.min(fu + wobble, 1 - fu - wobble) / gapU;
        const edgeV = Math.min(fv + wobble, 1 - fv - wobble) / gapV;
        const edge = Math.min(edgeU, edgeV);
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.45) * 0.38));
        const stoneH = hash(col + row * 7, row * 13);
        const warmShift = (hash(col * 3, row * 5) - 0.5) * 0.04;
        const lum = 0.89 + (stoneH - 0.5) * 0.08 + (weather - 0.5) * 0.05 + (fine - 0.5) * 0.07 + (grain - 0.5) * 0.02;
        r = lum * (1 + warmShift);
        g = lum * (1 + warmShift * 0.45);
        b = lum * (1 - warmShift * 0.75);
        // Subtle overhang shadow along top of each bed joint
        const bedShadow = 1 - (1 - face) * (0.28 * smooth(clamp01(1 - fv / 0.1)));
        cavityAo = (0.72 + 0.28 * (face * (0.86 + 0.14 * bevel))) * bedShadow;
        faceMask = face;
        // Smooth band-limited heightfield (no single-pixel grain spikes in normal map)
        const blockLift = (stoneH - 0.5) * 0.08;
        relief = 0.12 + face * (0.56 + 0.22 * bevel + (weather - 0.5) * 0.09 + (fine - 0.5) * 0.06 + blockLift);
        roughness = (0.7 + weather * 0.12 + (fine - 0.5) * 0.06) * face + 0.96 * (1 - face);
      } else if (kind === 'brick') {
        // Authentic 250 × 65 mm European kiln-fired clay brick (12 rows × 6 cols running bond)
        // with hand-moulded bevels, slight per-brick tilt, recessed sandy lime mortar & overhang AO.
        const rows = 12;
        const cols = 6;
        const row = Math.floor(v * rows);
        const stagger = (row % 2) * 0.5;
        const cell = u * cols + stagger;
        const col = Math.floor(cell) % cols;
        const fu = fract(cell),
          fv = fract(v * rows);
        // Gentle hand-moulded edge irregularity (smooth low-freq wobble, zero pixel static)
        const wobbleU = (weather - 0.5) * 0.005;
        const wobbleV = (weather - 0.5) * 0.009;
        const edgeU = Math.min(fu + wobbleU, 1 - fu - wobbleU) / 0.02;
        const edgeV = Math.min(fv + wobbleV, 1 - fv - wobbleV) / 0.062;
        const edge = Math.min(edgeU, edgeV);
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.35) * 0.45));
        const v1 = hash(col + row * 13, row * 7) - 0.5;
        const v2 = hash(col * 11, row * 19) - 0.5;
        // Clean hand-moulded clay grain & gentle kiln chamfer without crushing wall brightness
        const edgeBurn = (1 - bevel) * face * 0.032;
        const clayGrain = (weather - 0.5) * 0.045 + (fine - 0.5) * 0.04 + (grain - 0.5) * 0.02;
        const lum = Math.min(1, 0.97 + v1 * 0.075 + clayGrain - edgeBurn);
        r = lum * (1 + v2 * 0.035);
        g = lum * (1 - Math.abs(v2) * 0.02);
        b = lum * (1 - v2 * 0.04);
        // Mortar colour is injected neutrally in the shader via faceMask (channel B) so brick gets
        // realistic pale grey-sand lime mortar instead of pink-red mortar. Overhang AO gently deepens
        // the upper lip of each horizontal bed joint beneath the course above.
        const topLipShadow = 1 - (1 - face) * (0.22 * smooth(clamp01(1 - fv / 0.12)));
        cavityAo = (0.8 + 0.2 * (face * (0.9 + 0.1 * bevel))) * topLipShadow;
        faceMask = face;
        // Smooth, crisp hand-laid relief: subtle per-brick proudness + curved chamfered brick face
        const proud = v1 * 0.055;
        const pillow = Math.sin(fu * Math.PI) * Math.sin(fv * Math.PI) * 0.045;
        relief = 0.12 + face * (0.58 + 0.2 * bevel + pillow + proud + (weather - 0.5) * 0.05 + (fine - 0.5) * 0.035);
        roughness = (0.68 + weather * 0.12 + (fine - 0.5) * 0.05) * face + 0.96 * (1 - face);
      } else if (kind === 'paving') {
        // Dressed courtyard flagstones (6 rows × 4/5 slabs matching the shader's exact slab grid)
        const rows = 6;
        const row = Math.floor(v * rows);
        const cols = 4 + (row % 2);
        const stagger = fract(row * 0.43);
        const cell = u * cols + stagger;
        const col = Math.floor(cell) % cols;
        const fu = fract(cell),
          fv = fract(v * rows);
        const wobble = (weather - 0.5) * 0.004;
        const edge = Math.min(
          Math.min(fu + wobble, 1 - fu - wobble) / 0.015,
          Math.min(fv + wobble, 1 - fv - wobble) / 0.017,
        );
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.38) * 0.45));
        const s = hash(col + row * 5, row * 11) - 0.5;
        const warm = (hash(col * 7, row * 3) - 0.5) * 0.035;
        const lum = 0.89 + s * 0.07 + (weather - 0.5) * 0.05 + (fine - 0.5) * 0.065 + (grain - 0.5) * 0.02;
        r = lum * (1 + warm);
        g = lum * (1 + warm * 0.3);
        b = lum * (1 - warm * 0.7);
        cavityAo = 0.68 + 0.32 * (face * (0.88 + 0.12 * bevel));
        faceMask = face;
        relief = 0.14 + face * (0.56 + 0.18 * bevel + (weather - 0.5) * 0.07 + (fine - 0.5) * 0.05);
        roughness = (0.68 + weather * 0.12 + (fine - 0.5) * 0.06) * face + 0.96 * (1 - face);
      } else if (kind === 'tile') {
        const rows = 6,
          cols = 4;
        const row = Math.floor(v * rows),
          col = Math.floor(u * cols);
        const fu = fract(u * cols),
          fv = fract(v * rows);
        const edge = Math.min(Math.min(fu, 1 - fu) / 0.015, Math.min(fv, 1 - fv) / 0.015);
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.45) * 0.55));
        const v1 = (hash(col, row) - 0.5) * 0.035;
        const glaze = 0.97 + v1 + (weather - 0.5) * 0.02;
        r = g = b = glaze;
        cavityAo = 0.78 + 0.22 * (face * (0.94 + 0.06 * bevel));
        faceMask = face;
        relief = 0.18 + face * (0.6 + 0.18 * bevel + (weather - 0.5) * 0.015);
        roughness = (0.22 + weather * 0.1) * face + 0.9 * (1 - face);
      } else if (kind === 'terrazzo') {
        const fu = fract(u * 4),
          fv = fract(v * 4);
        const edge = Math.min(fu, 1 - fu, fv, 1 - fv);
        const face = smooth(clamp01(edge / 0.008));
        const slab = hash(Math.floor(u * 4), Math.floor(v * 4));
        const chipR = grain > 0.93 ? -0.18 : grain < 0.06 ? 0.06 : 0;
        const chipWarm = grain > 0.96 ? 0.08 : grain < 0.03 ? -0.06 : 0;
        const base = 0.92 + slab * 0.05 + (weather - 0.5) * 0.03 + chipR;
        r = base * (1 + chipWarm) * face + 0.56 * (1 - face);
        g = base * (1 + chipWarm * 0.3) * face + 0.56 * (1 - face);
        b = base * (1 - chipWarm * 0.6) * face + 0.55 * (1 - face);
        relief = 0.25 + face * (0.48 + (chipR !== 0 ? 0.04 : 0));
        roughness = (0.28 + weather * 0.12) * face + 0.84 * (1 - face);
      } else if (kind === 'oak' || kind === 'timber') {
        const planks = 12;
        const row = Math.floor(v * planks),
          across = fract(v * planks);
        const stagger = fract(row * 0.37);
        const along = fract(u + stagger);
        const seamA = Math.min(across, 1 - across) / 0.016;
        const seamB = Math.min(along, 1 - along) / 0.004;
        const seam = smooth(clamp01(Math.min(seamA, seamB)));
        const warp = noise(u, v, 8) * 5.2 + Math.sin(u * Math.PI * 4 + row * 1.7) * 2.0;
        const fibre = Math.sin(v * Math.PI * 2 * 180 + warp) * 0.5 + Math.sin(v * Math.PI * 2 * 54 + warp * 0.6) * 0.5;
        const plankTone = hash(Math.floor(u + stagger), row);
        const warm = (plankTone - 0.5) * 0.05;
        const lum = (0.89 + plankTone * 0.09 + fibre * 0.045 + (weather - 0.5) * 0.03) * (0.6 + 0.4 * seam);
        r = lum * (1 + warm + 0.015);
        g = lum * (1 + warm * 0.35);
        b = lum * (1 - warm * 0.7 - 0.025);
        relief = 0.16 + seam * (0.56 + fibre * 0.11 + (fine - 0.5) * 0.05);
        roughness =
          (kind === 'oak' ? 0.38 + weather * 0.14 - fibre * 0.04 : 0.64 + weather * 0.14) * seam + 0.9 * (1 - seam);
      } else if (kind === 'veneer') {
        const fibre = Math.sin(u * Math.PI * 2 * 110 + Math.sin(v * Math.PI * 2) * 1.5 + noise(u, v, 8) * 2.5);
        const lum = 0.95 + fibre * 0.03 + (weather - 0.5) * 0.025;
        r = lum * 1.01;
        g = lum;
        b = lum * 0.98;
        relief = 0.55 + fibre * 0.04;
        roughness = 0.38 + weather * 0.1;
      } else if (kind === 'roof') {
        // Architectural standing-seam patinated sheet metal (copper/zinc): crisp vertical seam ribs,
        // subtle horizontal lock joints, per-sheet patina oxidation variation & silky metallic finish.
        const cols = 6,
          rows = 4;
        const fu = fract(u * cols),
          fv = fract(v * rows);
        const seamDist = Math.min(fu, 1 - fu);
        const rib = smooth(clamp01(1 - seamDist / 0.032));
        const lockSeam = smooth(clamp01(fv / 0.03));
        const sheetCol = Math.floor(u * cols);
        const sheetRow = Math.floor(v * rows);
        const sheetVar = (hash(sheetCol * 7 + 3, sheetRow * 11 + 5) - 0.5) * 0.11;
        const patinaStreak = (weather - 0.5) * 0.09 + (fine - 0.5) * 0.05;
        const lum = clamp01((0.92 + sheetVar + patinaStreak) * (0.86 + 0.14 * lockSeam) + rib * 0.11);
        // Subtle verdigris oxidation colour shift between deeper bronze-teal seams and luminous seafoam faces
        r = lum * (0.94 - rib * 0.06);
        g = lum * (1.03 + patinaStreak * 0.15);
        b = lum * (1.01 + rib * 0.04);
        cavityAo = 0.84 + 0.16 * (1 - rib * 0.45) * (0.9 + 0.1 * lockSeam);
        relief = 0.24 + lockSeam * 0.18 + rib * 0.54 + (weather - 0.5) * 0.06;
        roughness = clamp01(0.38 + weather * 0.16 + (fine - 0.5) * 0.06 - rib * 0.1);
      } else if (kind === 'plaster') {
        // Fine trowelled mineral plaster; broad tonal variation comes from aperiodic world-space shading
        const trowel = (weather - 0.5) * 0.024 + (fine - 0.5) * 0.022;
        r = g = b = 0.98 + trowel;
        relief = 0.5 + (weather - 0.5) * 0.16 + (fine - 0.5) * 0.12;
        roughness = 0.82 + weather * 0.08;
      } else if (kind === 'carpet') {
        const weave = (hash(x >> 1, y >> 1) - 0.5) * 0.13 + Math.sin(x * 1.2) * Math.sin(y * 1.2) * 0.025;
        const lum = 0.89 + (weather - 0.5) * 0.06 + weave;
        r = g = b = lum;
        relief = 0.45 + weave * 1.3 + (fine - 0.5) * 0.14;
        roughness = 0.95;
      } else if (kind === 'wallpaper') {
        const curve = Math.cos(v * Math.PI * 16) * 0.2;
        const pattern = Math.abs(Math.sin((u * 8 + curve) * Math.PI));
        const ink = Math.max(0, 1 - pattern / 0.22);
        const seam = Math.min(u, 1 - u) < 0.004;
        const lum = 0.95 - ink * 0.13 - (seam ? 0.07 : 0) + (weather - 0.5) * 0.04;
        r = g = b = lum;
        relief = 0.5 + ink * 0.08 + (fine - 0.5) * 0.05;
        roughness = 0.88 - ink * 0.12;
      } else if (kind === 'grass') {
        // Fine blade texture without low-frequency repeating blobs; broad meadow variation lives in world space
        const blades = (fine - 0.5) * 0.26 + (grain - 0.5) * 0.18;
        const tuft = (weather - 0.5) * 0.1;
        const lum = 0.88 + tuft + blades;
        r = lum * (0.94 + fine * 0.07);
        g = lum * (1.03 - fine * 0.03);
        b = lum * 0.84;
        relief = 0.28 + fine * 0.46 + grain * 0.26;
        roughness = 0.92;
      } else if (kind === 'ceiling') {
        const cells = 4;
        const cu = u * cells,
          cv = v * cells;
        const fu = fract(cu),
          fv = fract(cv);
        const edge = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv)) / 0.022;
        const face = smooth(clamp01(edge));
        const lifted = hash(Math.floor(cu), Math.floor(cv));
        const fissure = noise(u, v, 40) * 0.55 + grain * 0.45;
        const lum = (0.9 * face + 1.0 * (1 - face)) * (1 + (lifted - 0.5) * 0.05) + (fissure - 0.5) * 0.06;
        r = g = b = lum;
        relief = face * (0.42 + (fissure - 0.5) * 0.28) + (1 - face) * 0.86;
        roughness = 0.92 - (1 - face) * 0.26;
      } else if (kind === 'concrete') {
        // Architectural precast / board-formed concrete panels with crisp reveal joints & subtle mineral pitting
        const pxCols = 2,
          pxRows = 2;
        const fu = fract(u * pxCols),
          fv = fract(v * pxRows);
        const edge = Math.min(Math.min(fu, 1 - fu), Math.min(fv, 1 - fv)) / 0.016;
        const face = smooth(clamp01(edge));
        const panelTone = (hash(Math.floor(u * pxCols), Math.floor(v * pxRows)) - 0.5) * 0.05;
        const pore = (weather - 0.5) * 0.045 + (fine - 0.5) * 0.035 + (grain - 0.5) * 0.025;
        const lum = (0.94 + panelTone + pore) * (0.82 + 0.18 * face);
        r = g = b = lum;
        relief = face * (0.56 + (fine - 0.5) * 0.16) + (1 - face) * 0.18;
        roughness = 0.8 + weather * 0.1;
        cavityAo = 0.74 + 0.26 * face;
        faceMask = face;
      } else if (kind === 'metal') {
        // Satin architectural standing-rib / cassette metal facade cladding
        const ribs = 8;
        const fu = fract(u * ribs),
          fv = fract(v * 2);
        const ribSeam = smooth(clamp01(Math.min(fu, 1 - fu) / 0.06));
        const horizSeam = smooth(clamp01(Math.min(fv, 1 - fv) / 0.02));
        const face = ribSeam * horizSeam;
        const brushed = (grain - 0.5) * 0.025 + Math.sin(u * ribs * Math.PI * 2) * 0.02;
        const lum = (0.93 + brushed) * (0.76 + 0.24 * face);
        r = g = b = lum;
        relief = 0.35 + face * 0.42;
        roughness = 0.34 + (1 - face) * 0.28 + weather * 0.06;
        cavityAo = 0.72 + 0.28 * face;
        faceMask = face;
      } else if (kind === 'glass') {
        // Modern curtain-wall glazing grid: dark anodized mullions & luminous reflective sky-tinted glass panes
        const cols = 3,
          rows = 2;
        const fu = fract(u * cols),
          fv = fract(v * rows);
        const mX = smooth(clamp01(Math.min(fu, 1 - fu) / 0.036));
        const mY = smooth(clamp01(Math.min(fv, 1 - fv) / 0.042));
        const pane = mX * mY;
        const spandrel = fv < 0.24 ? 0.65 : 1.0;
        const skyGrad = 0.78 + 0.28 * fv + (weather - 0.5) * 0.08;
        const paneTint = (hash(Math.floor(u * cols), Math.floor(v * rows)) - 0.5) * 0.07;
        r = pane * (0.64 * skyGrad * spandrel + paneTint) + (1 - pane) * 0.22;
        g = pane * (0.8 * skyGrad * spandrel + paneTint) + (1 - pane) * 0.23;
        b = pane * (0.94 * skyGrad * spandrel + paneTint) + (1 - pane) * 0.25;
        relief = pane * 0.25 + (1 - pane) * 0.88;
        roughness = pane * 0.14 + (1 - pane) * 0.45;
        cavityAo = 0.8 + 0.2 * pane;
        faceMask = pane;
      }

      const px = idx * 4;
      const albedo = images[0].data;
      albedo[px] = Math.round(clamp01(r) * 255);
      albedo[px + 1] = Math.round(clamp01(g) * 255);
      albedo[px + 2] = Math.round(clamp01(b) * 255);
      albedo[px + 3] = 255;

      heights[idx] = clamp01(relief);

      const rough = images[2].data;
      // Channel-packed ORM texture: R = cavity AO, G = PBR roughness (read by Three.js), B = face/mortar mask
      rough[px] = Math.round(clamp01(cavityAo) * 255);
      rough[px + 1] = Math.round(clamp01(roughness) * 255);
      rough[px + 2] = Math.round(clamp01(faceMask) * 255);
      rough[px + 3] = 255;
    }

  // Generate crisp tangent-space RGB normal map in channel 1
  heightToNormalData(heights, size, NORMAL_STRENGTH[kind], images[1].data);

  return canvases.map((canvas, i) => {
    contexts[i].putImageData(images[i], 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = i === 0 ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.anisotropy = 8;
    texture.repeat.set(1 / SCALE[kind][0], 1 / SCALE[kind][1]);
    return texture;
  });
}
