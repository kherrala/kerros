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
  brick: [1.82, 1.12],
  stone: [4.2, 2.2],
  plaster: [4.2, 4.2],
  timber: [3.6, 2.16],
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

const SIZE = 512;
let sharedNoise: { grain: Float64Array; weather: Float64Array; fine: Float64Array } | undefined;
function textureNoise() {
  if (!sharedNoise) {
    const grain = new Float64Array(SIZE * SIZE),
      weather = new Float64Array(SIZE * SIZE),
      fine = new Float64Array(SIZE * SIZE);
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        const u = x / SIZE,
          v = y / SIZE;
        grain[i] = hash(x, y);
        // Keep tile-baked noise at mid/high frequencies; low-frequency macro weathering is computed
        // aperiodically in world space so broad blotches never repeat across large walls or courtyards.
        weather[i] = noise(u, v, 10) * 0.45 + noise(u, v, 24) * 0.35 + noise(u, v, 52) * 0.2;
        fine[i] = noise(u, v, 28) * 0.55 + noise(u, v, 72) * 0.45;
      }
    sharedNoise = { grain, weather, fine };
  }
  return sharedNoise;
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
  stone: 3.4,
  brick: 3.6,
  paving: 2.8,
  roof: 3.2,
  oak: 1.6,
  timber: 2.1,
  terrazzo: 1.0,
  tile: 1.8,
  plaster: 0.7,
  grass: 2.4,
  carpet: 1.5,
  wallpaper: 0.6,
  veneer: 0.45,
  ceiling: 1.8,
};

/** Separate RGB albedo, tangent-space normal, and roughness maps for tactile PBR rendering. */
export function surfaceTextures(kind: SurfaceFinish) {
  const size = SIZE;
  const field = textureNoise();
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

      // Neutral RGB base (multiplies the authored surface colour) + subtle per-material chromatic nuance
      let r = 0.96,
        g = 0.96,
        b = 0.96;
      let relief = 0.55 + (fine - 0.5) * 0.14 + (grain - 0.5) * 0.06;
      let roughness = 0.84;

      if (kind === 'stone') {
        // Coursed dressed ashlar masonry (6 rows × 4/5/6 stones matching the shader's exact block grid)
        // with bevelled stone faces, chisel micro-grain & recessed mortar AO.
        const rows = 6;
        const row = Math.floor(v * rows);
        const fv = fract(v * rows);
        const cols = 4 + (row % 3);
        const stagger = fract(row * 0.37);
        const cell = u * cols + stagger;
        const col = Math.floor(cell) % cols;
        const fu = fract(cell);
        const gapU = 0.013;
        const gapV = 0.022;
        const wobble = (fine - 0.5) * 0.005;
        const edgeU = Math.min(fu + wobble, 1 - fu - wobble) / gapU;
        const edgeV = Math.min(fv + wobble, 1 - fv - wobble) / gapV;
        const edge = Math.min(edgeU, edgeV);
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.5) * 0.45));
        // Subtle intra-tile tone; strong non-repeating per-stone & macro variation comes from the shader.
        const stoneH = hash(col + row * 7, row * 13);
        const warmShift = (hash(col * 3, row * 5) - 0.5) * 0.04;
        const lum = 0.87 + (stoneH - 0.5) * 0.08 + (weather - 0.5) * 0.05 + (fine - 0.5) * 0.09 + (grain - 0.5) * 0.035;
        const sr = lum * (1 + warmShift);
        const sg = lum * (1 + warmShift * 0.45);
        const sb = lum * (1 - warmShift * 0.75);
        const mortar = 0.56 + (grain - 0.5) * 0.06;
        const ao = 0.86 + 0.14 * bevel;
        r = sr * ao * face + mortar * 0.99 * (1 - face);
        g = sg * ao * face + mortar * 0.98 * (1 - face);
        b = sb * ao * face + mortar * 0.95 * (1 - face);
        const pit = grain > 0.94 ? -0.1 : 0;
        relief = 0.08 + face * (0.58 + 0.22 * bevel + (fine - 0.5) * 0.16 + pit);
        roughness = (0.7 + weather * 0.12 + (fine - 0.5) * 0.08) * face + 0.95 * (1 - face);
      } else if (kind === 'brick') {
        const rows = 14;
        const cols = 7;
        const row = Math.floor(v * rows);
        const stagger = (row % 2) * 0.5;
        const cell = u * cols + stagger;
        const col = Math.floor(cell) % cols;
        const fu = fract(cell),
          fv = fract(v * rows);
        const edge = Math.min(Math.min(fu, 1 - fu) / 0.022, Math.min(fv, 1 - fv) / 0.062);
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.4) * 0.55));
        const v1 = hash(col, row) - 0.5;
        const v2 = hash(col * 11, row * 7) - 0.5;
        const lum = 0.89 + v1 * 0.1 + (weather - 0.5) * 0.04 + (fine - 0.5) * 0.06;
        const br = lum * (1 + v2 * 0.05);
        const bg = lum * (1 - Math.abs(v2) * 0.03);
        const bb = lum * (1 - v2 * 0.05);
        const mortar = 0.8 + (grain - 0.5) * 0.05;
        const ao = 0.88 + 0.12 * bevel;
        r = br * ao * face + mortar * (1 - face);
        g = bg * ao * face + mortar * 0.98 * (1 - face);
        b = bb * ao * face + mortar * 0.93 * (1 - face);
        relief = 0.1 + face * (0.62 + 0.18 * bevel + (fine - 0.5) * 0.12);
        roughness = (0.74 + fine * 0.12) * face + 0.96 * (1 - face);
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
        const wobble = (fine - 0.5) * 0.004;
        const edge = Math.min(
          Math.min(fu + wobble, 1 - fu - wobble) / 0.014,
          Math.min(fv + wobble, 1 - fv - wobble) / 0.016,
        );
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.4) * 0.5));
        const s = hash(col + row * 5, row * 11) - 0.5;
        const warm = (hash(col * 7, row * 3) - 0.5) * 0.035;
        const lum = 0.87 + s * 0.07 + (weather - 0.5) * 0.05 + (fine - 0.5) * 0.08 + (grain - 0.5) * 0.025;
        const joint = 0.5 + (grain - 0.5) * 0.05;
        r = lum * (1 + warm) * face + joint * 0.94 * (1 - face);
        g = lum * (1 + warm * 0.3) * face + joint * 0.96 * (1 - face);
        b = lum * (1 - warm * 0.7) * face + joint * 0.9 * (1 - face);
        relief = 0.12 + face * (0.58 + 0.18 * bevel + (fine - 0.5) * 0.14);
        roughness = (0.68 + weather * 0.12 + (fine - 0.5) * 0.06) * face + 0.95 * (1 - face);
      } else if (kind === 'tile') {
        const rows = 6,
          cols = 4;
        const row = Math.floor(v * rows),
          col = Math.floor(u * cols);
        const fu = fract(u * cols),
          fv = fract(v * rows);
        const edge = Math.min(Math.min(fu, 1 - fu) / 0.014, Math.min(fv, 1 - fv) / 0.014);
        const face = smooth(clamp01(edge));
        const bevel = smooth(clamp01((edge - 0.5) * 0.6));
        const v1 = (hash(col, row) - 0.5) * 0.04;
        const glaze = 0.96 + v1 + (weather - 0.5) * 0.02;
        const grout = 0.54;
        r = g = b = glaze * (0.94 + 0.06 * bevel) * face + grout * (1 - face);
        relief = 0.15 + face * (0.62 + 0.18 * bevel + (fine - 0.5) * 0.02);
        roughness = (0.22 + weather * 0.12) * face + 0.88 * (1 - face);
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
        // Architectural slate courses + standing-seam ribs (12 rows × 9 cols matching the shader's slate grid)
        const cols = 9,
          rows = 12;
        const seamDist = Math.min(fract(u * cols), 1 - fract(u * cols));
        const rib = smooth(clamp01(1 - seamDist / 0.024));
        const courseV = fract(v * rows);
        const courseRow = Math.floor(v * rows);
        const slateCol = Math.floor(u * cols);
        const step = smooth(clamp01(courseV / 0.045));
        const tileVar = (hash(slateCol, courseRow) - 0.5) * 0.08;
        const lum = (0.88 + tileVar + (weather - 0.5) * 0.05 + (fine - 0.5) * 0.04) * (0.78 + 0.22 * step) + rib * 0.12;
        r = lum * 0.98;
        g = lum * 0.99;
        b = lum * 1.03;
        relief = 0.2 + step * 0.42 + rib * 0.38 + (fine - 0.5) * 0.05;
        roughness = clamp01(0.44 + weather * 0.14 - rib * 0.1);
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
      }

      const px = idx * 4;
      const albedo = images[0].data;
      albedo[px] = Math.round(clamp01(r) * 255);
      albedo[px + 1] = Math.round(clamp01(g) * 255);
      albedo[px + 2] = Math.round(clamp01(b) * 255);
      albedo[px + 3] = 255;

      heights[idx] = clamp01(relief);

      const rough = images[2].data;
      const rv = Math.round(clamp01(roughness) * 255);
      rough[px] = rough[px + 1] = rough[px + 2] = rv;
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
