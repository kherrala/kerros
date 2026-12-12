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
    blockLum: 0.085,
    blockWarm: 0.03,
    macroLum: 0.07,
    macroWarm: 0.025,
    macroRough: 0.11,
    wallStreak: 0.045,
    baseDamp: 0.06,
    mortarLinear: [0.38, 0.36, 0.34],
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
    rows: 4,
    colsExpr: '6.0',
    staggerExpr: '0.0',
    shiftCourse: false,
    blockLum: 0.14,
    blockWarm: 0.05,
    macroLum: 0.2,
    macroWarm: 0.075,
    macroRough: 0.18,
    wallStreak: 0.12,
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
  concrete: {
    mode: 'grid',
    rows: 2,
    colsExpr: '2.0',
    staggerExpr: '0.0',
    blockLum: 0.06,
    blockWarm: 0.02,
    macroLum: 0.09,
    macroWarm: 0.03,
    macroRough: 0.12,
    wallStreak: 0.07,
    baseDamp: 0.09,
  },
  metal: {
    mode: 'grid',
    rows: 2,
    colsExpr: '8.0',
    staggerExpr: '0.0',
    blockLum: 0.05,
    blockWarm: 0.015,
    macroLum: 0.07,
    macroWarm: 0.02,
    macroRough: 0.09,
    wallStreak: 0.04,
  },
  glass: {
    mode: 'grid',
    rows: 2,
    colsExpr: '3.0',
    staggerExpr: '0.0',
    blockLum: 0.08,
    blockWarm: 0.02,
    macroLum: 0.06,
    macroWarm: 0.02,
    macroRough: 0.05,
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
float kNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(kHash12(i), kHash12(i + vec2(1.0, 0.0)), f.x),
    mix(kHash12(i + vec2(0.0, 1.0)), kHash12(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float kNoise3(vec3 p) {
  // Fast skew-projected 2D value noise (4 hashes vs 8) for walls & roofs: visually aperiodic in 3D at half GPU cost.
  vec2 q = p.xy + vec2(p.z * 0.713, p.z * 1.197);
  return kNoise2(q);
}
float kFbm3(vec3 p) {
  vec2 q = p.xy + vec2(p.z * 0.713, p.z * 1.197);
  return kNoise2(q) * 0.64 + kNoise2(q * 2.23 + vec2(11.3, 4.7)) * 0.36;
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
  material.customProgramCacheKey = () => `kerros-nat-v8-${kind}`;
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
           ${p.clinker ? `float kClinker = smoothstep(0.84, 0.98, kHash12(kBlockKey * 3.1 + vec2(17.2, 5.9))); kBlkL -= kClinker * 0.10; kBlkW -= kClinker * 0.03;` : ''}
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
         ${
           kind === 'brick'
             ? `float kBrickLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
                float kMortarTone = mix(0.64, 1.0, smoothstep(0.04, 0.24, kBrickLuma));
                vec3 kMortarBase = mix(vec3(${f(p.mortarLinear[0])}, ${f(p.mortarLinear[1])}, ${f(p.mortarLinear[2])}) * kMortarTone, diffuseColor.rgb, 0.10);`
             : `vec3 kMortarBase = mix(vec3(${f(p.mortarLinear[0])}, ${f(p.mortarLinear[1])}, ${f(p.mortarLinear[2])}), diffuseColor.rgb, 0.14);`
}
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
           float kMacroWarmN = kNoise3(vKerrosWorldPos * 0.065 + vec3(41.2, 17.6, 9.4));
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
             vec3 kWnNorm = normalize(vKerrosWorldNormal);
             float kIsWall = 1.0 - abs(kWnNorm.z);
             // Architectural sky-hemisphere lift on upward ledges/sills, soffit shading underneath,
             // and crisp street-level contact AO where exterior masonry meets the pavement.
             float kSkyBounce = 1.0 + kWnNorm.z * 0.065;
             float kGroundAo = mix(1.0 - 0.16 * kIsWall, 1.0, smoothstep(-0.05, 1.35, vKerrosWorldPos.z));
             ${blockMod}
             float kStreak = ${streakExpr};
             float kDamp = ${dampExpr};
             float kWarm = (kMacroWarmN - 0.5) * ${f(p.macroWarm)} + kBlkW;
             ${tintExpr}
             ${colorCombine}
             diffuseColor.rgb *= kSkyBounce * kGroundAo;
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
        ? 0.85
        : kind === 'brick'
          ? 0.72
          : kind === 'roof'
            ? 0.85
            : kind === 'paving'
              ? 0.8
              : kind === 'grass'
                ? 0.7
                : kind === 'oak' || kind === 'timber'
                  ? 0.55
                  : kind === 'tile' || kind === 'ceiling'
                    ? 0.5
                    : kind === 'plaster' || kind === 'veneer'
                      ? 0.28
                      : 0.5;
    const material = new THREE.MeshStandardMaterial({
      color,
      map,
      normalMap,
      normalScale: new THREE.Vector2(ns, ns),
      roughnessMap,
      roughness: 1,
      metalness: kind === 'metal' ? 0.65 : kind === 'roof' ? 0.5 : kind === 'glass' ? 0.35 : 0,
      envMapIntensity: kind === 'glass' ? 2.2 : kind === 'metal' ? 1.5 : 1,
      side: THREE.DoubleSide,
    });
    applyNaturalSurface(material, kind);
    material.userData.shared = true;
    material.userData.finish = kind;
    this.materials.set(key, material);
    return material;
  }
  glass(evening = false, lit = false, walk = false, pane = false) {
    const key = `glass:${evening}:${lit}:${walk}:${pane}`;
    if (!this.materials.has(key)) {
      const material = new THREE.MeshStandardMaterial({
        // Exterior view: dark absorptive plate glass with strong Nordic sky IBL specular.
        // Walk Mode interior view: clear translucent glazing so daylight and the real city outside shine through.
        color: walk ? (evening ? '#1b2b3d' : '#cfe3f0') : evening ? '#0c131d' : '#13202d',
        roughness: walk ? 0.06 : 0.045,
        metalness: walk ? 0.1 : 0.18,
        envMapIntensity: walk ? 1.5 : 3.4,
        emissive: '#ffd296',
        emissiveIntensity: evening && lit ? 0.65 : 0,
        transparent: true,
        opacity: walk ? (evening ? 0.34 : 0.22) : evening && lit ? 0.92 : 0.78,
        depthWrite: !walk,
        side: THREE.DoubleSide,
      });
      material.forceSinglePass = pane;
      material.userData.windowPane = pane;
      // Physically grounded Fresnel architectural glazing with anti-aliased procedural mullions,
      // recessed brick-reveal lintel shadow, Nordic sky reflection band, and warm boutique vitrine depth.
      material.customProgramCacheKey = () => `kerros-glass-v6-${evening ? 1 : 0}-${lit ? 1 : 0}-${walk ? 1 : 0}`;
      material.onBeforeCompile = shader => {
        shader.vertexShader =
          'varying vec3 vKGlassPos;\nvarying vec3 vKGlassNorm;\nvarying vec2 vKGlassUv;\n' +
          shader.vertexShader.replace(
            '#include <worldpos_vertex>',
            `#include <worldpos_vertex>
            {
              vec4 kGp = modelMatrix * vec4(transformed, 1.0);
              vKGlassPos = kGp.xyz;
              vKGlassNorm = normalize(mat3(modelMatrix) * objectNormal);
              vKGlassUv = uv;
            }`,
          );
        shader.fragmentShader =
          `varying vec3 vKGlassPos;\nvarying vec3 vKGlassNorm;\nvarying vec2 vKGlassUv;\n
           float kGHash(vec3 p) {
             p = fract(p * 0.1031);
             p += dot(p, p.zyx + 31.32);
             return fract((p.x + p.y) * p.z);
           }\n` +
          shader.fragmentShader
            .replace(
              '#include <map_fragment>',
              `#include <map_fragment>
              float kGFresnel = 0.0;
              float kGShowcase = 0.0;
              float kGSkylight = 0.0;
              float kGMullion = 0.0;
              float kGRevealAo = 1.0;
              {
                vec3 kView = normalize(cameraPosition - vKGlassPos);
                vec3 kNorm = normalize(vKGlassNorm);
                float kNdotV = abs(dot(kNorm, kView));
                kGFresnel = pow(1.0 - kNdotV, 2.3);
                kGShowcase = 1.0 - smoothstep(4.8, 6.4, vKGlassPos.z);
                kGSkylight = smoothstep(0.45, 0.85, abs(kNorm.z));
                // Anti-aliased slender dark-bronze mullion & transom lines on vertical windows
                if (kGSkylight < 0.5) {
                  float kMx = abs(vKGlassUv.x - 0.5);
                  float kMy = abs(vKGlassUv.y - 0.70);
                  float kFwX = max(0.011, fwidth(vKGlassUv.x) * 1.25);
                  float kFwY = max(0.009, fwidth(vKGlassUv.y) * 1.25);
                  float kBarV = 1.0 - smoothstep(0.015, 0.015 + kFwX, kMx);
                  float kBarH = 1.0 - smoothstep(0.013, 0.013 + kFwY, kMy);
                  float kEdge = 1.0 - smoothstep(0.024, 0.024 + kFwX, min(min(vKGlassUv.x, 1.0 - vKGlassUv.x), min(vKGlassUv.y, 1.0 - vKGlassUv.y)));
                  kGMullion = clamp(max(max(kBarV, kBarH), kEdge), 0.0, 1.0);
                  // Deep masonry top-lintel & jamb shadow so every window sits recessed in the facade
                  float kTopAo = mix(0.44, 1.0, smoothstep(1.0, 0.74, vKGlassUv.y));
                  float kSideAo = mix(0.76, 1.0, smoothstep(0.0, 0.14, min(vKGlassUv.x, 1.0 - vKGlassUv.x)));
                  kGRevealAo = kTopAo * kSideAo;
                }
                // Deep architectural glass base tinted subtly by reflected Helsinki sky at grazing angles
                vec3 kGlassBase = mix(vec3(0.045, 0.072, 0.105), vec3(0.16, 0.23, 0.30), kGFresnel);
                vec3 kBronzeBar = vec3(0.10, 0.092, 0.084);
                diffuseColor.rgb = mix(kGlassBase * kGRevealAo, kBronzeBar, kGMullion);
                diffuseColor.a = mix(${walk ? 'opacity' : evening && lit ? '0.94' : '0.84'}, 0.97, clamp(kGFresnel + kGMullion + kGSkylight * 0.14, 0.0, 1.0));
              }`,
            )
            .replace(
              '#include <emissivemap_fragment>',
              `#include <emissivemap_fragment>
              {
                vec3 kCell = floor(vec3(vKGlassPos.xy * 0.31, vKGlassPos.z * 0.24));
                float kRoomRnd = kGHash(kCell);
                float kLocalZ = fract(vKGlassPos.z * 0.24);
                float kCeilShade = smoothstep(0.95, 0.18, kLocalZ);
                // Crisp Nordic sky & soft cloud sheen across the upper window glass (stays luminous even at 56° pitch)
                float kCloudWave = 0.5 + 0.5 * sin(vKGlassPos.x * 0.065 + vKGlassPos.y * 0.045 + vKGlassUv.y * 3.1);
                float kSkyBand = smoothstep(0.12, 0.88, vKGlassUv.y) * (0.62 + 0.38 * kCloudWave);
                float kSubtleLit = 0.28 + 0.52 * smoothstep(0.22, 0.86, kRoomRnd);
                // Subtle architectural venetian blind / ceiling band on upper floors
                float kUpperBlind = smoothstep(0.55, 0.88, vKGlassUv.y) * step(0.62, kRoomRnd) * 0.18;
                vec3 kWarmOffice = vec3(0.28, 0.25, 0.21) * (0.45 + 0.55 * kCeilShade + kUpperBlind) * kSubtleLit * ${evening ? '0.95' : '0.18'};
                // Warm museum-lit Aleksanterinkatu showcase vitrines on ground floor
                float kVitrineGrad = smoothstep(0.05, 0.72, vKGlassUv.y) * (0.72 + 0.28 * sin(vKGlassUv.x * 9.42));
                vec3 kShowcaseGlow = vec3(0.52, 0.44, 0.34) * kVitrineGrad * kGShowcase * ${evening ? '1.15' : '0.34'};
                vec3 kInteriorGlow = (kWarmOffice + kShowcaseGlow) * (1.0 - kGFresnel * 0.55) * (1.0 - kGSkylight) * (1.0 - kGMullion) * kGRevealAo;
                vec3 kSkyColor = ${evening ? 'vec3(0.12, 0.19, 0.32)' : 'vec3(0.46, 0.62, 0.78)'};
                vec3 kSkyRefl = kSkyColor * (kGFresnel * 0.52 + kSkyBand * ${evening ? '0.10' : '0.26'} + kGSkylight * 0.34) * (1.0 - kGMullion) * mix(0.55, 1.0, kGRevealAo);
                totalEmissiveRadiance += kInteriorGlow + kSkyRefl;
              }`,
            );
      };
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
  /** Photorealistic 512px multi-bay PBR architectural facade (4 bays × 2 storeys = 10.4 m × 6.6 m) with
   *  matched roughnessMap (glossy glass vs matte masonry) and bumpMap (recessed reveals, sills & cornices). */
  facade(kind: string, color = '#c8c4bc') {
    const key = `facade2:${kind}:${color}`;
    if (!this.materials.has(key)) {
      const S = 512;
      const c = document.createElement('canvas');
      const rC = document.createElement('canvas');
      const bC = document.createElement('canvas');
      c.width = c.height = rC.width = rC.height = bC.width = bC.height = S;
      const g = c.getContext('2d')!;
      const rg = rC.getContext('2d')!;
      const bg = bC.getContext('2d')!;
      const base = new THREE.Color(color);
      const col = (m = 1, w = 0) =>
        `rgb(${Math.min(255, Math.max(0, Math.round((base.r * m + w) * 255)))},${Math.min(255, Math.max(0, Math.round((base.g * m + w * 0.5) * 255)))},${Math.min(255, Math.max(0, Math.round((base.b * m - w * 0.5) * 255)))})`;
      const fill = (
        ctx: CanvasRenderingContext2D,
        x: number,
        y: number,
        w: number,
        h: number,
        s: string | CanvasGradient,
      ) => {
        ctx.fillStyle = s;
        ctx.fillRect(x, y, w, h);
      };
      // Deterministic per-cell hash so all 8 windows have natural interior blind/light/reflection variation
      const hash = (a: number, b: number) => {
        const x = Math.sin(a * 127.1 + b * 311.7 + base.r * 91.3) * 43758.5453;
        return x - Math.floor(x);
      };

      // Default matte wall roughness (0.86) and mid bump (160)
      fill(rg, 0, 0, S, S, '#dcdcdc');
      fill(bg, 0, 0, S, S, '#a8a8a8');

      const drawGlassPane = (x: number, y: number, w: number, h: number, seed: number, bright = 1) => {
        // Glossy glass in roughness map (0.14) and recessed in bump map
        fill(rg, x, y, w, h, '#242424');
        fill(bg, x, y, w, h, '#383838');
        const gr = g.createLinearGradient(x, y, x, y + h);
        const sky = 0.85 + seed * 0.3;
        const cTop = `rgb(${Math.round(74 * sky * bright)},${Math.round(104 * sky * bright)},${Math.round(128 * sky * bright)})`;
        const cMid = `rgb(${Math.round(46 * bright)},${Math.round(64 * bright)},${Math.round(80 * bright)})`;
        const cBot = `rgb(${Math.round(30 * bright)},${Math.round(40 * bright)},${Math.round(52 * bright)})`;
        gr.addColorStop(0, cTop);
        gr.addColorStop(0.55, cMid);
        gr.addColorStop(1, cBot);
        fill(g, x, y, w, h, gr);
        // Subtle half-drawn Nordic venetian blind or warm interior room depth on ~45% of bays
        if (seed > 0.58) {
          const bh = Math.round(h * (0.25 + (seed - 0.58) * 0.9));
          fill(g, x + 2, y + 2, w - 4, bh, 'rgba(222,216,204,0.34)');
          for (let ly = y + 6; ly < y + bh; ly += 6) fill(g, x + 2, ly, w - 4, 1, 'rgba(60,65,70,0.18)');
        } else if (seed < 0.28) {
          fill(g, x + 2, y + h * 0.35, w - 4, h * 0.62, 'rgba(232,196,142,0.16)');
        }
        // Soft diagonal Nordic sky cloud highlight across upper glass
        g.fillStyle = `rgba(230,242,252,${(0.12 + seed * 0.12).toFixed(2)})`;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + w * 0.82, y);
        g.lineTo(x, y + h * 0.64);
        g.fill();
        // Top lintel interior shadow band
        fill(g, x, y, w, Math.max(4, h * 0.08), 'rgba(10,14,18,0.42)');
      };

      if (kind === 'glass') {
        fill(g, 0, 0, S, S, col(0.82));
        fill(rg, 0, 0, S, S, '#484848');
        for (let row = 0; row < 2; row++) {
          const y0 = row * 256;
          // Recessed structural floor slab spandrel behind glass
          fill(g, 0, y0, S, 42, col(0.56));
          fill(g, 0, y0 + 42, S, 5, 'rgba(220,234,246,0.45)');
          fill(rg, 0, y0, S, 44, '#606060');
          fill(bg, 0, y0, S, 44, '#d8d8d8');
          for (let colI = 0; colI < 4; colI++) {
            const x0 = colI * 128;
            drawGlassPane(x0 + 5, y0 + 48, 118, 200, hash(colI, row), 1.32);
            // Crisp brushed silver-aluminum vertical mullions
            fill(g, x0, y0, 5, 256, 'rgba(186,198,210,0.88)');
            fill(g, x0 + 123, y0, 5, 256, 'rgba(186,198,210,0.88)');
            fill(bg, x0, y0, 5, 256, '#f0f0f0');
            fill(bg, x0 + 123, y0, 5, 256, '#f0f0f0');
          }
          fill(g, 0, y0 + 249, S, 7, 'rgba(165,178,190,0.85)');
          fill(bg, 0, y0 + 249, S, 7, '#e8e8e8');
        }
      } else if (kind === 'wood' || kind === 'timber') {
        fill(g, 0, 0, S, S, col(1));
        for (let x = 0; x < S; x += 12) {
          const t = 0.92 + hash(x, 3) * 0.16;
          fill(g, x, 0, 10, S, col(t));
          fill(g, x + 10, 0, 2, S, 'rgba(38,24,12,0.34)');
          fill(bg, x + 10, 0, 2, S, '#484848');
        }
        fill(g, 0, 252, S, 6, 'rgba(34,22,12,0.28)');
        fill(bg, 0, 252, S, 6, '#383838');
      } else if (kind === 'metal') {
        fill(g, 0, 0, S, S, col(1));
        fill(rg, 0, 0, S, S, '#585858');
        for (let row = 0; row < 4; row++)
          for (let ci = 0; ci < 4; ci++) {
            const t = 0.96 + hash(ci, row) * 0.08;
            fill(g, ci * 128 + 2, row * 128 + 2, 124, 124, col(t));
            fill(g, ci * 128, row * 128, 128, 2, 'rgba(20,25,30,0.35)');
            fill(g, ci * 128, row * 128, 2, 128, 'rgba(20,25,30,0.35)');
            fill(bg, ci * 128, row * 128, 128, 2, '#505050');
          }
      } else {
        // Subtle architectural masonry base with fine mineral grain & subtle horizontal ashlar/plaster courses
        fill(g, 0, 0, S, S, col(1));
        const isModernist = kind === 'plaster' || kind === 'concrete';
        const courses = kind === 'brick' ? 32 : 16;
        const ch = S / courses;
        for (let i = 0; i < courses; i++) {
          const v = 0.97 + hash(i, 9) * 0.06;
          fill(g, 0, i * ch, S, ch, col(v, (hash(i, 2) - 0.5) * 0.015));
          fill(g, 0, i * ch, S, 1.5, kind === 'brick' ? 'rgba(0,0,0,0.1)' : 'rgba(0,0,0,0.045)');
          if (kind === 'brick') {
            const off = (i % 2) * 16;
            for (let bx = off; bx < S; bx += 32) fill(g, bx, i * ch, 1.2, ch, 'rgba(0,0,0,0.08)');
          }
        }
        for (let row = 0; row < 2; row++) {
          const y0 = row * 256;
          // Crisp storey cornice & shadow drip line
          fill(g, 0, y0, S, 10, col(1.08));
          fill(g, 0, y0 + 10, S, 4, 'rgba(0,0,0,0.16)');
          fill(bg, 0, y0, S, 10, '#e8e8e8');
          fill(bg, 0, y0 + 10, S, 4, '#505050');

          if (isModernist) {
            // 1930s–1960s Helsinki Functionalist / Modernist horizontal ribbon windows
            const wy = y0 + 58;
            const wh = 128;
            fill(g, 0, wy - 4, S, 4, 'rgba(0,0,0,0.22)');
            fill(g, 0, wy + wh + 2, S, 6, col(1.12));
            fill(g, 0, wy + wh + 8, S, 3, 'rgba(0,0,0,0.18)');
            fill(bg, 0, wy + wh + 2, S, 6, '#e6e6e6');
            for (let ci = 0; ci < 4; ci++) {
              const wx = ci * 128 + 10;
              const ww = 108;
              fill(g, wx - 3, wy - 3, ww + 6, wh + 6, col(0.68));
              drawGlassPane(wx, wy, ww, wh, hash(ci, row), 1.05);
              // Slim modernist center mullion
              fill(g, wx + ww / 2 - 2, wy, 4, wh, col(0.88));
              fill(bg, wx + ww / 2 - 2, wy, 4, wh, '#c4c4c4');
            }
          } else {
            // Historic Helsinki granite/brick tall proportioned T-mullioned windows
            for (let ci = 0; ci < 4; ci++) {
              const wx = ci * 128 + 30;
              const wy = y0 + 44;
              const ww = 68;
              const wh = 148;
              // Stone/brick recessed reveal frame
              fill(g, wx - 5, wy - 5, ww + 10, wh + 10, col(0.74));
              fill(bg, wx - 5, wy - 5, ww + 10, wh + 10, '#727272');
              drawGlassPane(wx, wy, ww, wh, hash(ci, row), 0.98);
              // Slender Helsinki T-window mullions (vertical post + upper transom bar)
              fill(g, wx + ww / 2 - 2, wy + 2, 4, wh - 4, '#dcd6c8');
              fill(g, wx + 2, wy + 44, ww - 4, 4, '#dcd6c8');
              fill(bg, wx + ww / 2 - 2, wy + 2, 4, wh - 4, '#c8c8c8');
              fill(bg, wx + 2, wy + 44, ww - 4, 4, '#c8c8c8');
              // Projecting granite/stone sill ledge & underside shadow
              fill(g, wx - 8, wy + wh + 2, ww + 16, 8, col(1.14));
              fill(g, wx - 8, wy + wh + 10, ww + 16, 4, 'rgba(0,0,0,0.22)');
              fill(bg, wx - 8, wy + wh + 2, ww + 16, 8, '#f0f0f0');
            }
          }
        }
      }

      const setupTex = (canvas: HTMLCanvasElement, srgb: boolean) => {
        const tex = new THREE.CanvasTexture(canvas);
        if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1 / 10.4, 1 / 6.6);
        tex.anisotropy = 8;
        this.textures.push(tex);
        return tex;
      };
      const map = setupTex(c, true);
      const roughnessMap = setupTex(rC, false);
      const bumpMap = setupTex(bC, false);
      const material = new THREE.MeshStandardMaterial({
        color: '#ffffff',
        map,
        roughnessMap,
        bumpMap,
        bumpScale: kind === 'glass' ? 0.015 : 0.045,
        roughness: 1,
        metalness: kind === 'glass' ? 0.32 : kind === 'metal' ? 0.58 : 0.05,
      });
      material.userData.shared = true;
      material.userData.finish = `facade2-${kind}`;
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
