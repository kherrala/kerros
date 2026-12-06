import * as THREE from 'three';
import { surfaceTextures, type SurfaceFinish } from './textures';

type NaturalProfile = {
  mode: 'course' | 'hex' | 'grid';
  rows?: number;
  colsExpr?: string;
  staggerExpr?: string;
  shiftCourse?: boolean;
  hexFreq?: number;
  blockLum?: number;
  blockWarm?: number;
  macroLum: number;
  macroWarm: number;
  macroRough: number;
  wallStreak?: number;
  baseDamp?: number;
  grassTint?: boolean;
  /** Independent neutral linear RGB mortar/grout colour blended where ORM channel B (face mask) is 0. */
  mortarLinear?: [number, number, number];
  /** Authentic kiln-fired darker clinker brick variation on ~20% of bricks. */
  clinker?: boolean;
};

export const NATURAL_PROFILES: Record<SurfaceFinish, NaturalProfile> = {
  stone: {
    mode: 'course',
    rows: 6,
    colsExpr: '4.0 + mod(kTileRow, 3.0)',
    staggerExpr: 'fract(kTileRow * 0.37)',
    shiftCourse: true,
    blockLum: 0.17,
    blockWarm: 0.065,
    macroLum: 0.18,
    macroWarm: 0.08,
    macroRough: 0.16,
    wallStreak: 0.11,
    baseDamp: 0.14,
    mortarLinear: [0.27, 0.26, 0.24],
  },
  paving: {
    mode: 'course',
    rows: 6,
    colsExpr: '4.0 + mod(kTileRow, 2.0)',
    staggerExpr: 'fract(kTileRow * 0.43)',
    shiftCourse: true,
    blockLum: 0.15,
    blockWarm: 0.055,
    macroLum: 0.2,
    macroWarm: 0.09,
    macroRough: 0.18,
    mortarLinear: [0.22, 0.22, 0.2],
  },
  brick: {
    mode: 'course',
    rows: 12,
    colsExpr: '6.0',
    staggerExpr: 'mod(kTileRow, 2.0) * 0.5',
    shiftCourse: true,
    blockLum: 0.24,
    blockWarm: 0.11,
    macroLum: 0.15,
    macroWarm: 0.06,
    macroRough: 0.16,
    wallStreak: 0.1,
    baseDamp: 0.14,
    mortarLinear: [0.46, 0.43, 0.38],
    clinker: true,
  },
  oak: {
    mode: 'course',
    rows: 12,
    colsExpr: '1.0',
    staggerExpr: 'fract(kTileRow * 0.37)',
    shiftCourse: true,
    blockLum: 0.11,
    blockWarm: 0.05,
    macroLum: 0.1,
    macroWarm: 0.045,
    macroRough: 0.14,
  },
  timber: {
    mode: 'course',
    rows: 12,
    colsExpr: '1.0',
    staggerExpr: 'fract(kTileRow * 0.37)',
    shiftCourse: true,
    blockLum: 0.14,
    blockWarm: 0.06,
    macroLum: 0.16,
    macroWarm: 0.07,
    macroRough: 0.16,
    wallStreak: 0.07,
    baseDamp: 0.1,
  },
  roof: {
    mode: 'course',
    rows: 12,
    colsExpr: '9.0',
    staggerExpr: '0.0',
    shiftCourse: false,
    blockLum: 0.13,
    blockWarm: 0.045,
    macroLum: 0.18,
    macroWarm: 0.07,
    macroRough: 0.18,
    wallStreak: 0.08,
  },
  grass: {
    mode: 'hex',
    hexFreq: 1.15,
    macroLum: 0.24,
    macroWarm: 0.13,
    macroRough: 0.12,
    grassTint: true,
  },
  plaster: {
    mode: 'hex',
    hexFreq: 0.85,
    macroLum: 0.065,
    macroWarm: 0.025,
    macroRough: 0.09,
    wallStreak: 0.045,
    baseDamp: 0.05,
  },
  carpet: {
    mode: 'hex',
    hexFreq: 1.1,
    macroLum: 0.11,
    macroWarm: 0.03,
    macroRough: 0.08,
  },
  terrazzo: {
    mode: 'hex',
    hexFreq: 0.9,
    macroLum: 0.08,
    macroWarm: 0.03,
    macroRough: 0.12,
  },
  tile: {
    mode: 'grid',
    rows: 6,
    colsExpr: '4.0',
    staggerExpr: '0.0',
    blockLum: 0.04,
    blockWarm: 0.015,
    macroLum: 0.04,
    macroWarm: 0.015,
    macroRough: 0.08,
    mortarLinear: [0.42, 0.43, 0.44],
  },
  ceiling: {
    mode: 'grid',
    rows: 4,
    colsExpr: '4.0',
    staggerExpr: '0.0',
    blockLum: 0.035,
    blockWarm: 0.01,
    macroLum: 0.04,
    macroWarm: 0.01,
    macroRough: 0.06,
  },
  wallpaper: {
    mode: 'grid',
    macroLum: 0.045,
    macroWarm: 0.02,
    macroRough: 0.07,
  },
  veneer: {
    mode: 'grid',
    macroLum: 0.05,
    macroWarm: 0.025,
    macroRough: 0.08,
  },
};

const GLSL_NOISE_HELPERS = /* glsl */ `
varying vec3 vKerrosWorldPos;
varying vec3 vKerrosWorldNormal;
float kHash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
vec2 kHash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}
float kHash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
float kNoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(kHash13(i + vec3(0.0, 0.0, 0.0)), kHash13(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(kHash13(i + vec3(0.0, 1.0, 0.0)), kHash13(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(kHash13(i + vec3(0.0, 0.0, 1.0)), kHash13(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(kHash13(i + vec3(0.0, 1.0, 1.0)), kHash13(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}
float kFbm3(vec3 p) {
  return kNoise3(p) * 0.54 + kNoise3(p * 2.17 + vec3(11.3, 4.7, 7.1)) * 0.30 + kNoise3(p * 4.73 + vec3(23.1, 17.9, 3.3)) * 0.16;
}
`;

const GLSL_HEX_HELPER = /* glsl */ `
void kHex(vec2 uv, float freq, out vec2 o1, out vec2 o2, out vec2 o3, out vec3 w) {
  vec2 g = vec2(uv.x - uv.y * 0.57735027, uv.y * 1.15470054) * freq;
  vec2 i = floor(g);
  vec2 f = fract(g);
  vec2 i1 = i, i2, i3 = i + vec2(1.0, 1.0);
  if (f.x > f.y) {
    i2 = i + vec2(1.0, 0.0);
    w = vec3(1.0 - f.x, f.x - f.y, f.y);
  } else {
    i2 = i + vec2(0.0, 1.0);
    w = vec3(1.0 - f.y, f.y - f.x, f.x);
  }
  w = pow(max(w, vec3(0.0001)), vec3(3.5));
  w /= (w.x + w.y + w.z);
  o1 = kHash22(i1);
  o2 = kHash22(i2);
  o3 = kHash22(i3);
}
vec4 kSampleHex(sampler2D tex, vec2 uv, vec2 dx, vec2 dy, vec2 o1, vec2 o2, vec2 o3, vec3 w) {
  return textureGrad(tex, uv + o1, dx, dy) * w.x
       + textureGrad(tex, uv + o2, dx, dy) * w.y
       + textureGrad(tex, uv + o3, dx, dy) * w.z;
}
`;

/** Patch a standard material so large surfaces never show repeating texture grids:
 *  - organic finishes (`grass`, `plaster`, `carpet`, `terrazzo`) use 3-tap simplex-triangle
 *    stochastic UV bombing via `textureGrad`
 *  - coursed finishes (`stone`, `paving`, `brick`, `oak`, `timber`, `roof`) apply per-course
 *    non-repeating horizontal UV offsets and exact per-block mineral/tone hashes
 *  - every finish gains aperiodic 3D world-space macro weathering, vertical rain streaks on walls,
 *    and subtle macro roughness variation. */
export function applyNaturalSurface(material: THREE.MeshStandardMaterial, kind: SurfaceFinish) {
  const p = NATURAL_PROFILES[kind];
  const f = (n: number) => n.toFixed(4);
  material.customProgramCacheKey = () => `kerros-nat-v2-${kind}`;
  material.onBeforeCompile = shader => {
    shader.vertexShader =
      'varying vec3 vKerrosWorldPos;\nvarying vec3 vKerrosWorldNormal;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        {
          vec4 kWp = vec4( transformed, 1.0 );
          #ifdef USE_BATCHING
            kWp = batchingMatrix * kWp;
          #endif
          #ifdef USE_INSTANCING
            kWp = instanceMatrix * kWp;
          #endif
          kWp = modelMatrix * kWp;
          vKerrosWorldPos = kWp.xyz;
          vec3 kWn = objectNormal;
          #ifdef USE_BATCHING
            kWn = mat3( batchingMatrix ) * kWn;
          #endif
          #ifdef USE_INSTANCING
            kWn = mat3( instanceMatrix ) * kWn;
          #endif
          vKerrosWorldNormal = normalize( mat3( modelMatrix ) * kWn );
        }`,
      );

    const uvSetup =
      p.mode === 'hex'
        ? `vec2 kO1, kO2, kO3; vec3 kHexW;
           kHex(vMapUv, ${f(p.hexFreq ?? 1)}, kO1, kO2, kO3, kHexW);
           vec4 sampledDiffuseColor = kSampleHex(map, vMapUv, kDdx, kDdy, kO1, kO2, kO3, kHexW);`
        : p.mode === 'course' && p.shiftCourse
          ? `float kCourse = floor(vMapUv.y * ${f(p.rows!)});
             vec2 kSampleUv = vec2(vMapUv.x + kHash12(vec2(kCourse, 19.37)), vMapUv.y);
             vec4 sampledDiffuseColor = textureGrad(map, kSampleUv, kDdx, kDdy);`
          : `vec2 kSampleUv = vMapUv;
             vec4 sampledDiffuseColor = texture2D(map, kSampleUv);`;

    const blockMod =
      p.rows && p.colsExpr && p.blockLum
        ? `float kCourseId = floor(vMapUv.y * ${f(p.rows)});
           float kTileRow = mod(kCourseId, ${f(p.rows)});
           float kCols = ${p.colsExpr};
           float kBlockId = floor(kSampleUv.x * kCols + ${p.staggerExpr ?? '0.0'});
           vec2 kBlockKey = vec2(kBlockId, kCourseId);
           float kBlkL = (kHash12(kBlockKey + vec2(3.1, 7.7)) - 0.5) * ${f(p.blockLum)};
           float kBlkW = (kHash12(kBlockKey * 1.7 + vec2(13.4, 2.9)) - 0.5) * ${f(p.blockWarm ?? 0)};
           ${p.clinker ? `float kClinker = smoothstep(0.74, 0.96, kHash12(kBlockKey * 3.1 + vec2(17.2, 5.9))); kBlkL -= kClinker * 0.24; kBlkW -= kClinker * 0.07;` : ''}
           kBlockRough = (kHash12(kBlockKey * 2.3 + vec2(5.2, 11.1)) - 0.5) * 0.11;`
        : `float kBlkL = 0.0; float kBlkW = 0.0;`;

    const streakExpr = p.wallStreak
      ? kind === 'roof'
        ? `(kNoise3(vec3(vKerrosWorldPos.xy * 0.32, vKerrosWorldPos.z * 0.18)) - 0.5) * ${f(p.wallStreak)}`
        : `(kNoise3(vec3(vKerrosWorldPos.xy * 0.52, vKerrosWorldPos.z * 0.075)) - 0.5) * kIsWall * ${f(p.wallStreak)}`
      : '0.0';

    const dampExpr = p.baseDamp
      ? `smoothstep(2.0 + (kMacro - 0.5) * 1.4, -0.2, vKerrosWorldPos.z) * kIsWall * ${f(p.baseDamp)}`
      : '0.0';

    const tintExpr = p.grassTint
      ? `vec3 kTint = vec3(1.0 + kWarm * 1.15, 1.0 + kWarm * 0.15, 1.0 - kWarm * 1.25);`
      : `vec3 kTint = vec3(1.0 + kWarm, 1.0 + kWarm * 0.35, 1.0 - kWarm * 0.75);`;

    const ormSample =
      p.mode === 'hex'
        ? `kSampleHex(roughnessMap, vRoughnessMapUv, kDdx, kDdy, kO1, kO2, kO3, kHexW)`
        : p.mode === 'course' && p.shiftCourse
          ? `textureGrad(roughnessMap, kSampleUv, kDdx, kDdy)`
          : `texture2D(roughnessMap, vRoughnessMapUv)`;

    const normalSample =
      p.mode === 'hex'
        ? `vec3 mapN = kSampleHex(normalMap, vNormalMapUv, kDdx, kDdy, kO1, kO2, kO3, kHexW).xyz * 2.0 - 1.0;`
        : p.mode === 'course' && p.shiftCourse
          ? `vec3 mapN = textureGrad(normalMap, kSampleUv, kDdx, kDdy).xyz * 2.0 - 1.0;`
          : `vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;`;

    const colorCombine = p.mortarLinear
      ? `float kWeatherScale = clamp(1.0 + (kMacro - 0.5) * ${f(p.macroLum)} + kStreak - kDamp, 0.72, 1.24);
         vec3 kFaceCol = diffuseColor.rgb * sampledDiffuseColor.rgb * kTint * clamp(kWeatherScale + kBlkL, 0.58, 1.24);
         vec3 kMortarBase = mix(vec3(${f(p.mortarLinear[0])}, ${f(p.mortarLinear[1])}, ${f(p.mortarLinear[2])}), diffuseColor.rgb, 0.14);
         vec3 kMortarCol = kMortarBase * clamp(kWeatherScale, 0.72, 1.18);
         diffuseColor.rgb = mix(kMortarCol, kFaceCol, kOrm.b) * kOrm.r;
         diffuseColor.a *= sampledDiffuseColor.a;`
      : `float kLum = 1.0 + (kMacro - 0.5) * ${f(p.macroLum)} + kBlkL + kStreak - kDamp;
         sampledDiffuseColor.rgb *= kTint * clamp(kLum, 0.72, 1.24) * kOrm.r;
         diffuseColor *= sampledDiffuseColor;`;

    shader.fragmentShader =
      GLSL_NOISE_HELPERS +
      (p.mode === 'hex' ? GLSL_HEX_HELPER : '') +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `float kMacro = kFbm3(vKerrosWorldPos * 0.085);
           float kMacroWarmN = kFbm3(vKerrosWorldPos * 0.065 + vec3(41.2, 17.6, 9.4));
           float kBlockRough = 0.0;
           vec4 kOrm = vec4(1.0, 0.84, 1.0, 1.0);
           #ifdef USE_MAP
             vec2 kDdx = dFdx(vMapUv);
             vec2 kDdy = dFdy(vMapUv);
             ${uvSetup}
             #ifdef USE_ROUGHNESSMAP
               kOrm = ${ormSample};
             #endif
             #ifdef DECODE_VIDEO_TEXTURE
               sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
             #endif
             float kIsWall = 1.0 - abs(normalize(vKerrosWorldNormal).z);
             ${blockMod}
             float kStreak = ${streakExpr};
             float kDamp = ${dampExpr};
             float kWarm = (kMacroWarmN - 0.5) * ${f(p.macroWarm)} + kBlkW;
             ${tintExpr}
             ${colorCombine}
           #endif`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor = roughness;
           #ifdef USE_ROUGHNESSMAP
             #ifdef USE_MAP
               float kRawRough = kOrm.g;
             #else
               float kRawRough = texture2D( roughnessMap, vRoughnessMapUv ).g;
             #endif
             roughnessFactor *= clamp(kRawRough + (kMacro - 0.5) * ${f(p.macroRough)} + kBlockRough, 0.14, 0.99);
           #endif`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#ifdef USE_NORMALMAP_TANGENTSPACE
             #ifdef USE_MAP
               ${normalSample}
             #else
               vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
             #endif
             mapN.xy *= normalScale;
             normal = normalize( tbn * mapN );
           #else
             #include <normal_fragment_maps>
           #endif`,
        );
  };
}

/** Clone a standard material while preserving its custom shader hooks (`Material.clone` drops them). */
export function cloneMaterial(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const copy = base.clone();
  copy.onBeforeCompile = base.onBeforeCompile;
  copy.customProgramCacheKey = base.customProgramCacheKey;
  return copy;
}

/** Small deterministic, metre-scaled textures keep exported projects independent of CDNs. */
export class MaterialLibrary {
  private materials = new Map<string, THREE.MeshStandardMaterial>();
  private textures: THREE.Texture[] = [];
  // Slightly glossier than fully matte: with an environment present, roughness is what decides how
  // much tonal gradient a large surface picks up across its extent. At 0.85 a big floor plate shades
  // almost uniformly and reads as flat paper; easing it back lets the sky/ground gradient sweep across.
  solid(color: string, roughness = 0.72) {
    const key = `solid:${color}:${roughness}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshStandardMaterial({ color, roughness, side: THREE.DoubleSide });
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  /** The active storey's own plate, when the stack has storeys under it. Opaque enough to read as
   *  the floor you are standing on, sheer enough that the levels beneath show through it — without
   *  this the plate is a lid and "All floors" shows one. depthWrite stays on: the plate must still
   *  occlude its own walls' hidden faces, and the ghosts below carry depthWrite off already, so they
   *  blend rather than fight it. */
  plate(color: string, roughness = 0.72) {
    const key = `plate:${color}:${roughness}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshStandardMaterial({
        color,
        roughness,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      });
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  /** A lit ceiling. Its underside faces down, so every light in the scene misses it and a plain
   *  material renders it as the darkest thing in the room — which is the opposite of what a ceiling
   *  full of fittings looks like from beneath. Emissive is the honest fix: the ceiling is not lit,
   *  it is the thing doing the lighting, and `tint` is whatever the floor's lamps are. */
  luminous(color: string, tint: string, strength: number, finish?: SurfaceFinish) {
    const key = `luminous:${color}:${tint}:${strength.toFixed(2)}:${finish ?? ''}`;
    if (!this.materials.has(key)) {
      // Built on the finish's own material when there is one, so the ceiling keeps its tile grid and
      // its fissured face and gains the emission on top — a lit ceiling is still a ceiling, and a
      // flat glowing plane overhead is the one surface a room cannot have.
      const material = finish
        ? cloneMaterial(this.get(finish, color))
        : new THREE.MeshStandardMaterial({ color, roughness: 0.9, side: THREE.DoubleSide });
      material.emissive = new THREE.Color(tint);
      material.emissiveIntensity = strength;
      // The emission follows the finish's own map. Flat emission over a patterned surface washes the
      // pattern out — and on a ceiling it is also wrong: the light comes through the tiles, not
      // through the metal grid holding them up.
      material.emissiveMap = material.map;
      material.side = THREE.DoubleSide;
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  /** A polished twin of a finish, for the floor you are standing on in walk mode. Seen from above a
   *  floor is a flat patch of its own colour and matte is right; seen along at eye level it is the
   *  one surface in the room that shows you where the light is, because a grazing angle is where
   *  reflectance lives. The roughness map still multiplies through, so the polish keeps the finish's
   *  own variation instead of turning the plate into a mirror. */
  polished(base: THREE.MeshStandardMaterial, roughness = 0.5): THREE.MeshStandardMaterial {
    const key = `polished:${base.uuid}:${roughness}`;
    if (!this.materials.has(key)) {
      const material = cloneMaterial(base);
      material.roughness = roughness;
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  /** A vertex-coloured twin of an existing material, so geometry can carry baked shading without
   *  doubling the palette. Cached per source material: everything drawn with the twin must supply a
   *  colour attribute, since a merge needs matching attributes across all its geometries. */
  shaded(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
    const key = `shaded:${base.uuid}`;
    if (!this.materials.has(key)) {
      const material = cloneMaterial(base);
      material.vertexColors = true;
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  /** Translucent variant for de-emphasised floors in the stacked view. */
  ghost(color: string, opacity = 0.17) {
    const key = `ghost:${color}:${opacity}`;
    if (!this.materials.has(key)) {
      // A ghost tinted with its own colour is invisible: interiors are pale, backgrounds are pale,
      // and pale-on-pale at low opacity measures 1.0:1 against the map — the building disappears.
      //
      // Darken rather than tint towards a fixed slate. Both make a ghost visible; only darkening
      // keeps the colour it started as, and a stacked view where every storey has been recoloured
      // the same grey cannot show you that the storeys differ. Multiplying preserves the hue and
      // chroma relationships the floor palette was built to carry.
      //
      // Opacity is shared out across the stack, because a ghost is never seen alone: seventeen
      // storeys layer seventeen of them with depthWrite off and nothing sorting back-to-front, so a
      // value that reads well on a house compounds into an opaque mass on a tower. The caller scales
      // it by how many levels are actually stacked.
      const tint = new THREE.Color(color).multiplyScalar(0.42);
      const material = new THREE.MeshStandardMaterial({
        color: tint,
        roughness: 0.9,
        side: THREE.DoubleSide,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  private finishes = new Map<SurfaceFinish, THREE.Texture[]>();
  get(kind: SurfaceFinish, color: string): THREE.MeshStandardMaterial {
    const key = `${kind}:${color}`;
    if (this.materials.has(key)) return this.materials.get(key)!;
    let maps = this.finishes.get(kind);
    if (!maps) {
      maps = surfaceTextures(kind);
      this.finishes.set(kind, maps);
      this.textures.push(...maps);
    }
    const [map, normalMap, roughnessMap] = maps;
    const ns =
      kind === 'stone'
        ? 1.0
        : kind === 'brick'
          ? 0.95
          : kind === 'roof'
            ? 0.95
            : kind === 'paving'
              ? 0.9
              : kind === 'grass'
                ? 0.75
                : kind === 'oak' || kind === 'timber'
                  ? 0.65
                  : kind === 'tile' || kind === 'ceiling'
                    ? 0.55
                    : kind === 'plaster' || kind === 'veneer'
                      ? 0.3
                      : 0.55;
    const material = new THREE.MeshStandardMaterial({
      color,
      map,
      normalMap,
      normalScale: new THREE.Vector2(ns, ns),
      roughnessMap,
      roughness: 1,
      metalness: kind === 'roof' ? 0.36 : 0,
      side: THREE.DoubleSide,
    });
    applyNaturalSurface(material, kind);
    material.userData.shared = true;
    material.userData.finish = kind;
    this.materials.set(key, material);
    return material;
  }
  glass(evening = false, lit = false) {
    const key = `glass:${evening}:${lit}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshPhysicalMaterial({
        // Daylight glazing was a muted grey-green that went nearly black against a bright wall —
        // the colour of old float glass in a photograph, not of a window you are looking at. A pale
        // sky tint with less metal in it reads as glass with daylight behind it.
        color: evening ? '#5b6a75' : '#b9d2dc',
        roughness: 0.1,
        metalness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        envMapIntensity: 2.1,
        emissive: '#ffc780',
        emissiveIntensity: evening && lit ? 0.65 : 0,
        // Glass you can see through. It was opaque, so a window was a coloured panel in a wall and
        // a room stayed a sealed box however many openings it had; the light in the plan came only
        // from the missing ceiling. Kept well short of invisible — a pane has to read as a pane at
        // a distance, and a fully clear one leaves nothing but its frame.
        transparent: true,
        opacity: evening && lit ? 0.92 : 0.42,
        // Still writes depth. Without it a pane occludes nothing, which is invisible on a house and
        // catastrophic on a tower: a hundred glazed storeys all show through one another and the
        // building becomes a haze with no floor you can pick out.
        depthWrite: true,
        side: THREE.DoubleSide,
      });
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  metal(color = '#626c6d') {
    const key = `metal:${color}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshStandardMaterial({ color, metalness: 0.72, roughness: 0.32 });
      material.userData.shared = true;
      this.materials.set(key, material);
    }
    return this.materials.get(key)!;
  }
  /** One image per step; the UVs follow the machine's run, including rotated/reversed flights. */
  escalator() {
    const key = 'escalator-tread';
    if (!this.materials.has(key)) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 512;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#a4aaac';
      ctx.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 4) {
        ctx.fillStyle = '#30383c';
        ctx.fillRect(x, 0, 1, 512);
        ctx.fillStyle = '#d5dadb';
        ctx.fillRect(x + 1, 0, 1, 512);
      }
      ctx.fillStyle = '#dcb735';
      ctx.fillRect(0, 0, 512, 12);
      ctx.fillRect(0, 500, 512, 12);
      ctx.fillRect(0, 0, 8, 512);
      ctx.fillRect(504, 0, 8, 512);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const material = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map,
        bumpMap: map,
        bumpScale: 0.002,
        metalness: 0.65,
        roughness: 0.38,
        side: THREE.DoubleSide,
      });
      material.userData.shared = true;
      material.userData.finish = 'escalator-tread';
      this.materials.set(key, material);
      this.textures.push(map);
    }
    return this.materials.get(key)!;
  }
  dispose() {
    this.materials.forEach(m => m.dispose());
    this.textures.forEach(t => t.dispose());
    this.materials.clear();
    this.finishes.clear();
    this.textures = [];
  }
}
