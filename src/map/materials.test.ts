import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { NATURAL_PROFILES, applyNaturalSurface, cloneMaterial } from './materials';
import type { SurfaceFinish } from './textures';

const FINISHES = Object.keys(NATURAL_PROFILES) as SurfaceFinish[];

describe('Natural anti-tiling material shaders', () => {
  it('patches vertex and fragment shaders cleanly for every SurfaceFinish', () => {
    const keys = new Set<string>();
    for (const kind of FINISHES) {
      const mat = new THREE.MeshStandardMaterial();
      applyNaturalSurface(mat, kind);
      const key = mat.customProgramCacheKey();
      expect(key).toContain(kind);
      keys.add(key);

      const shader = {
        uniforms: {},
        vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      };
      mat.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, {} as THREE.WebGLRenderer);

      expect(shader.vertexShader).toContain('varying vec3 vKerrosWorldPos;');
      expect(shader.vertexShader).toContain('vKerrosWorldNormal = normalize');
      expect(shader.fragmentShader).toContain('float kMacro = kFbm3(vKerrosWorldPos');
      expect(shader.fragmentShader).not.toContain('#include <map_fragment>');
      expect(shader.fragmentShader).not.toContain('#include <roughnessmap_fragment>');
      // Normal map block handles tangent-space anti-tiling explicitly
      expect(shader.fragmentShader).toContain('#ifdef USE_NORMALMAP_TANGENTSPACE');

      const profile = NATURAL_PROFILES[kind];
      if (profile.mode === 'hex') {
        expect(shader.fragmentShader).toContain('kSampleHex(map,');
        expect(shader.fragmentShader).toContain('kSampleHex(normalMap,');
        expect(shader.fragmentShader).toContain('kSampleHex(roughnessMap,');
      } else if (profile.mode === 'course' && profile.shiftCourse) {
        expect(shader.fragmentShader).toContain('textureGrad(map, kSampleUv');
        expect(shader.fragmentShader).toContain('textureGrad(normalMap, kSampleUv');
        expect(shader.fragmentShader).toContain('textureGrad(roughnessMap, kSampleUv');
      }
      if (profile.mortarLinear) {
        expect(shader.fragmentShader).toContain('kMortarCol');
        expect(shader.fragmentShader).toContain('mix(kMortarCol, kFaceCol, kOrm.b) * kOrm.r');
      }
      if (profile.clinker) {
        expect(shader.fragmentShader).toContain('kClinker');
      }
      mat.dispose();
    }
    expect(keys.size).toBe(FINISHES.length);
  });

  it('preserves onBeforeCompile and customProgramCacheKey when cloning materials', () => {
    const base = new THREE.MeshStandardMaterial();
    applyNaturalSurface(base, 'stone');
    const copy = cloneMaterial(base);
    expect(copy.onBeforeCompile).toBe(base.onBeforeCompile);
    expect(copy.customProgramCacheKey()).toBe(base.customProgramCacheKey());
    base.dispose();
    copy.dispose();
  });
});
