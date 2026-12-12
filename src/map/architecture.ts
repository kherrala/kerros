import * as THREE from 'three';
import type { BuildingPart, BuildingRoof, Point, RoofSection, SiteObject } from '../model/types';
import { distance, openRing, pointInRing, rotate, segmentProjection } from '../model/geometry';
import { MaterialLibrary } from './materials';
import { metricUVs } from './surfaces';

type ProjectXY = (point: Point) => Point;
const standard = (color: string, roughness = 0.8) => new THREE.MeshStandardMaterial({ color, roughness });
/** Pre-converted non-indexed unit cube template so furniture fixtures avoid per-box RoundedBoxGeometry
 *  + toNonIndexed allocation churn on floor switches (16× fewer triangles and ~15× faster builds). */
const FIXTURE_UNIT_BOX = (() => {
  const b = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const pos = new Float32Array(b.getAttribute('position').array as Float32Array);
  const norm = new Float32Array(b.getAttribute('normal').array as Float32Array);
  b.dispose();
  return { pos, norm };
})();
const box = (
  group: THREE.Group,
  w: number,
  d: number,
  h: number,
  x: number,
  y: number,
  z: number,
  material: THREE.Material,
) => {
  const srcP = FIXTURE_UNIT_BOX.pos;
  const pos = new Float32Array(srcP.length);
  for (let i = 0; i < srcP.length; i += 3) {
    pos[i] = srcP[i] * w;
    pos[i + 1] = srcP[i + 1] * d;
    pos[i + 2] = srcP[i + 2] * h;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(FIXTURE_UNIT_BOX.norm.slice(), 3));
  metricUVs(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z + h / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
};
function cylinder(
  group: THREE.Group,
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  material: THREE.Material,
  segments = 10,
  castShadow = true,
) {
  const delta = b.clone().sub(a);
  if (delta.length() < 0.001) return;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, delta.length(), segments), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
  mesh.castShadow = castShadow;
  group.add(mesh);
}

function tileGeometry() {
  const points: number[] = [],
    indices: number[] = [];
  for (let y = 0; y < 2; y++)
    for (let i = 0; i <= 10; i++) {
      const x = i / 10;
      points.push((x - 0.5) * 0.305, (y - 0.5) * 0.36, 0.02 + 0.025 * Math.sin(x * Math.PI * 2) + y * 0.012);
    }
  for (let i = 0; i < 10; i++) {
    indices.push(i, i + 1, i + 12, i, i + 12, i + 11);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** Convex eaves fan into a ridge. Each plane receives actual interlocking tile geometry. */
export function makeRoof(
  roof: BuildingRoof,
  projectXY: ProjectXY,
  id: string,
  materials: MaterialLibrary,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.entityId = id;
  group.userData.roof = true;
  const area = roof.sections.reduce((sum, section) => {
    const ring = openRing(section.footprint);
    return (
      sum +
      Math.abs(
        ring.reduce((a, p, i) => {
          const q = ring[(i + 1) % ring.length];
          return a + p[0] * q[1] - q[0] * p[1];
        }, 0),
      ) /
        2
    );
  }, 0);
  const sheetMetal = area > 180;
  const roofMaterial = sheetMetal
    ? materials.get('roof', roof.color)
    : new THREE.MeshStandardMaterial({
        color: roof.color,
        roughness: 0.74,
        metalness: 0.03,
        side: THREE.DoubleSide,
      });
  const trim = materials.solid('#c8c1b4'),
    gutter = materials.metal('#4c5555'),
    bronze = materials.metal('#47433d'),
    brass = materials.metal('#c7a55b'),
    tiles = tileGeometry();
  const ROOF_FINISH: Record<string, ['stone' | 'roof', string]> = {
    slate: ['stone', '#586068'],
    copper: ['roof', '#5d8578'],
    zinc: ['roof', '#848b90'],
    metal: ['roof', '#848b90'],
    tile: ['roof', '#9d5d47'],
  };
  const materialFor = (section: RoofSection) => {
    const m = section.material;
    if (m === 'glass') return materials.glass(false);
    if (m === 'brick' || m === 'stone') return materials.get(m, section.color ?? roof.color);
    if (m && ROOF_FINISH[m]) return materials.get(ROOF_FINISH[m][0], section.color ?? ROOF_FINISH[m][1]);
    if (section.color && section.color !== roof.color)
      return sheetMetal
        ? materials.get('roof', section.color)
        : new THREE.MeshStandardMaterial({
            color: section.color,
            roughness: 0.74,
            metalness: 0.03,
            side: THREE.DoubleSide,
          });
    return roofMaterial;
  };
  function plane(section: RoofSection, a: Point, b: Point) {
    const secMat = materialFor(section);
    const isGlass = section.material === 'glass';
    const isMasonry = section.material === 'brick' || section.material === 'stone';
    const pa = projectXY(a),
      pb = projectXY(b),
      ra = projectXY(segmentProjection(a, ...section.ridge).point),
      rb = projectXY(segmentProjection(b, ...section.ridge).point);
    let points = [
      new THREE.Vector3(...pa, section.eave),
      new THREE.Vector3(...pb, section.eave),
      new THREE.Vector3(...rb, section.peak),
      new THREE.Vector3(...ra, section.peak),
    ];
    points = points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1]) > 0.001);
    if (points.length > 2 && points.at(-1)!.distanceTo(points[0]) < 0.001) points.pop();
    if (points.length < 3) return;
    let normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize();
    if (normal.z < 0) {
      points.reverse();
      normal.negate();
    }
    const u = points[1].clone().sub(points[0]).normalize(),
      v = normal.clone().cross(u).normalize(),
      base = points[0];
    const polygon = points.map(p => [p.clone().sub(base).dot(u), p.clone().sub(base).dot(v)] as Point);
    const positions = points.flatMap(p => p.toArray()),
      indices: number[] = [];
    for (let i = 1; i < points.length - 1; i++) indices.push(0, i, i + 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(polygon.flat(), 2));
    const face = new THREE.Mesh(geometry, secMat);
    face.castShadow = face.receiveShadow = true;
    group.add(face);
    const minX = Math.min(...polygon.map(p => p[0])),
      maxX = Math.max(...polygon.map(p => p[0])),
      minY = Math.min(...polygon.map(p => p[1])),
      maxY = Math.max(...polygon.map(p => p[1]));
    const matrices: THREE.Matrix4[] = [];
    // Clay tiles, fascia boards, gutters and ridge poles are all house-scale flourishes. On a large
    // roof the tile scan alone runs to hundreds of thousands of iterations — each with a point-in-ring
    // test — and emits as many instances; the trims meanwhile draw as bright seams straight across
    // what should read as one sheet. Past a modest budget the plane is left plain, which is what the
    // roof of a department store or a warehouse actually is.
    const detailed = !sheetMetal && !isGlass && !isMasonry && ((maxX - minX) / 0.3) * ((maxY - minY) / 0.33) <= 1200;
    if (isGlass) {
      // Architectural skylight glazing bars (dark bronze mullions across the glass pitch).
      const spacing = Math.max(1.8, (maxX - minX) / 14);
      for (let x = Math.ceil(minX / spacing) * spacing; x < maxX; x += spacing) {
        const cuts: number[] = [];
        polygon.forEach((pA, i) => {
          const pB = polygon[(i + 1) % polygon.length];
          if ((pA[0] <= x && pB[0] > x) || (pB[0] <= x && pA[0] > x))
            cuts.push(pA[1] + ((pB[1] - pA[1]) * (x - pA[0])) / (pB[0] - pA[0]));
        });
        cuts.sort((x1, x2) => x1 - x2);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const at = (y: number) =>
            base.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(normal, 0.03);
          cylinder(group, at(cuts[i]), at(cuts[i + 1]), 0.045, bronze, 4, false);
        }
      }
      cylinder(
        group,
        new THREE.Vector3(...pa, section.eave + 0.04),
        new THREE.Vector3(...pb, section.eave + 0.04),
        0.06,
        bronze,
        4,
        false,
      );
      return;
    }
    if (isMasonry) return;
    if (sheetMetal && (maxX - minX) * (maxY - minY) > 22) {
      // Raised standing seams remain legible when texture mipmaps fade at city scale, capped to a
      // compact draw count so multi-building districts stay at 60 fps.
      const spacing = Math.max(2.6, (maxX - minX) / 14);
      for (let x = Math.ceil(minX / spacing) * spacing; x < maxX; x += spacing) {
        const cuts: number[] = [];
        polygon.forEach((a, i) => {
          const b = polygon[(i + 1) % polygon.length];
          if ((a[0] <= x && b[0] > x) || (b[0] <= x && a[0] > x))
            cuts.push(a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
        });
        cuts.sort((a, b) => a - b);
        for (let i = 0; i + 1 < cuts.length; i += 2) {
          const at = (y: number) =>
            base.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(normal, 0.025);
          cylinder(group, at(cuts[i]), at(cuts[i + 1]), 0.018, gutter, 4, false);
        }
      }
    }
    if (detailed)
      for (let y = minY + 0.19; y < maxY; y += 0.33)
        for (let x = minX + 0.16; x < maxX; x += 0.3) {
          if (
            !(
              [
                [-0.153, -0.18],
                [0.153, -0.18],
                [0.153, 0.18],
                [-0.153, 0.18],
              ] as Point[]
            ).every(([dx, dy]) => pointInRing([x + dx, y + dy], polygon))
          )
            continue;
          matrices.push(
            new THREE.Matrix4()
              .makeBasis(u, v, normal)
              .setPosition(base.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(normal, 0.018)),
          );
        }
    if (matrices.length) {
      const batch = new THREE.InstancedMesh(tiles, roofMaterial, matrices.length);
      matrices.forEach((matrix, i) => {
        batch.setMatrixAt(i, matrix);
        const tone = new THREE.Color().setScalar(0.92 + (i % 11) * 0.015);
        batch.setColorAt(i, tone);
      });
      batch.instanceMatrix.needsUpdate = true;
      batch.castShadow = batch.receiveShadow = true;
      group.add(batch);
    }
    if (!detailed && !sheetMetal) return;
    // White fascia and rain gutter along the eave.
    const edgeA = new THREE.Vector3(...pa, section.eave - 0.08),
      edgeB = new THREE.Vector3(...pb, section.eave - 0.08);
    cylinder(group, edgeA, edgeB, 0.07, trim, 6, false);
    cylinder(
      group,
      edgeA.clone().add(new THREE.Vector3(0, 0, -0.12)),
      edgeB.clone().add(new THREE.Vector3(0, 0, -0.12)),
      0.045,
      gutter,
      4,
      false,
    );
    if (detailed && ra[0] === rb[0] && ra[1] === rb[1])
      cylinder(
        group,
        new THREE.Vector3(...ra, section.peak + 0.05),
        new THREE.Vector3(...pa, section.eave + 0.05),
        0.09,
        roofMaterial,
      );
  }
  const addRawMesh = (pos: number[], uvs: number[], mat: THREE.Material) => {
    if (!pos.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  };
  roof.sections.forEach(section => {
    const outline = openRing(section.footprint);
    const secMat = materialFor(section);
    // A section with no fall is a deck, not a pitch. Fanning it from the ridge the way a sloped plane
    // is fanned lays overlapping coplanar quads over each other, whose per-quad normals disagree just
    // enough to show as creases across what should be one flat surface. Triangulate it once instead.
    if (Math.abs(section.peak - section.eave) < 0.001) {
      const shape = new THREE.Shape(outline.map(pt => new THREE.Vector2(...projectXY(pt))));
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
      geometry.translate(0, 0, -0.14);
      metricUVs(geometry);
      const deck = new THREE.Mesh(geometry, secMat);
      deck.position.z = section.peak;
      deck.castShadow = deck.receiveShadow = true;
      group.add(deck);
      return;
    }
    // Single-slope skillion (shed) roof sloping linearly from high edge `ridge` down to `eave`
    if (section.shape === 'skillion' && section.peak > section.eave + 0.01) {
      const pts2d = outline.map(pt => projectXY(pt));
      const r0 = projectXY(section.ridge[0]);
      const r1 = projectXY(section.ridge[1]);
      const rx = r1[0] - r0[0];
      const ry = r1[1] - r0[1];
      const rLen = Math.hypot(rx, ry) || 1;
      // Unsigned perpendicular distance from high-edge line through r0->r1
      const distFromLine = (p: Point) => Math.abs((p[0] - r0[0]) * ry - (p[1] - r0[1]) * rx) / rLen;
      const dists = pts2d.map(distFromLine);
      const maxDist = Math.max(0.1, ...dists);
      const heights = dists.map(d => section.peak - (section.peak - section.eave) * (d / maxDist));
      const contour = pts2d.map(([x, y]) => new THREE.Vector2(x, y));
      const tris = THREE.ShapeUtils.triangulateShape(contour, []);
      if (tris.length) {
        const pos: number[] = [];
        const uvs: number[] = [];
        const addTri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
          const n = b.clone().sub(a).cross(c.clone().sub(a));
          if (n.z < 0) [b, c] = [c, b];
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
          uvs.push(a.x, a.y, b.x, b.y, c.x, c.y);
        };
        for (const [i0, i1, i2] of tris) {
          addTri(
            new THREE.Vector3(pts2d[i0][0], pts2d[i0][1], heights[i0]),
            new THREE.Vector3(pts2d[i1][0], pts2d[i1][1], heights[i1]),
            new THREE.Vector3(pts2d[i2][0], pts2d[i2][1], heights[i2]),
          );
        }
        addRawMesh(pos, uvs, secMat);

        // Close side gable/parapet skirt walls between the sloped edge and the flat eave plane
        const skirtPos: number[] = [];
        const skirtUvs: number[] = [];
        for (let i = 0; i < pts2d.length; i++) {
          const j = (i + 1) % pts2d.length;
          const h0 = heights[i],
            h1 = heights[j];
          if (h0 <= section.eave + 0.02 && h1 <= section.eave + 0.02) continue;
          const [x0, y0] = pts2d[i];
          const [x1, y1] = pts2d[j];
          const segL = Math.hypot(x1 - x0, y1 - y0);
          skirtPos.push(
            x0,
            y0,
            section.eave,
            x1,
            y1,
            section.eave,
            x1,
            y1,
            h1,
            x0,
            y0,
            section.eave,
            x1,
            y1,
            h1,
            x0,
            y0,
            h0,
          );
          skirtUvs.push(0, section.eave, segL, section.eave, segL, h1, 0, section.eave, segL, h1, 0, h0);
        }
        addRawMesh(skirtPos, skirtUvs, secMat);
      }
      return;
    }
    // Smooth hemispherical dome or bulbous Nordic/Orthodox onion spire
    if ((section.shape === 'dome' || section.shape === 'onion') && section.peak > section.eave + 0.01) {
      const pts2d = outline.map(pt => projectXY(pt));
      const cx = pts2d.reduce((s, p) => s + p[0], 0) / pts2d.length;
      const cy = pts2d.reduce((s, p) => s + p[1], 0) / pts2d.length;
      const h = section.peak - section.eave;
      const bands = section.shape === 'onion' ? 14 : 10;
      const profile = (t: number): [number, number] => {
        if (section.shape === 'dome') {
          return [Math.cos((t * Math.PI) / 2), Math.sin((t * Math.PI) / 2)];
        }
        // Bulbous onion profile: swells to 1.18x at t=0.28, then tapers in a classic ogee cusp to 0 at t=1
        const r =
          t < 0.35
            ? 0.92 + 0.26 * Math.sin((t / 0.35) * (Math.PI / 2))
            : 1.18 * Math.pow(Math.max(0, 1 - (t - 0.35) / 0.65), 1.65);
        return [r, t];
      };
      const pos: number[] = [];
      const uvs: number[] = [];
      const n = pts2d.length;
      const ringPt = (idx: number, scale: number, z: number): THREE.Vector3 => {
        const p = pts2d[idx % n];
        return new THREE.Vector3(cx + (p[0] - cx) * scale, cy + (p[1] - cy) * scale, z);
      };
      for (let b = 0; b < bands; b++) {
        const t0 = b / bands;
        const t1 = (b + 1) / bands;
        const [r0, z0f] = profile(t0);
        const [r1, z1f] = profile(t1);
        const z0 = section.eave + h * z0f;
        const z1 = section.eave + h * z1f;
        for (let i = 0; i < n; i++) {
          const p00 = ringPt(i, r0, z0);
          const p10 = ringPt(i + 1, r0, z0);
          const p11 = ringPt(i + 1, r1, z1);
          const p01 = ringPt(i, r1, z1);
          const u0 = (i / n) * 8;
          const u1 = ((i + 1) / n) * 8;
          pos.push(p00.x, p00.y, p00.z, p10.x, p10.y, p10.z, p11.x, p11.y, p11.z);
          uvs.push(u0, t0 * 4, u1, t0 * 4, u1, t1 * 4);
          if (r1 > 1e-4) {
            pos.push(p00.x, p00.y, p00.z, p11.x, p11.y, p11.z, p01.x, p01.y, p01.z);
            uvs.push(u0, t0 * 4, u1, t1 * 4, u0, t1 * 4);
          }
        }
      }
      addRawMesh(pos, uvs, secMat);
      if (section.material === 'glass') {
        // Architectural meridian glazing ribs on glass domes/rotundas
        const step = Math.max(1, Math.floor(n / 12));
        for (let i = 0; i < n; i += step) {
          for (let b = 0; b < bands; b++) {
            const [r0, z0f] = profile(b / bands);
            const [r1, z1f] = profile((b + 1) / bands);
            cylinder(
              group,
              ringPt(i, r0, section.eave + h * z0f),
              ringPt(i, r1, section.eave + h * z1f),
              0.045,
              bronze,
              4,
              false,
            );
          }
        }
      } else if (section.shape === 'onion' && h >= 2.5) {
        // Finial spire + gilded orb crowning an onion spire
        cylinder(
          group,
          new THREE.Vector3(cx, cy, section.peak - 0.1),
          new THREE.Vector3(cx, cy, section.peak + 2.2),
          0.055,
          bronze,
        );
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), brass);
        orb.position.set(cx, cy, section.peak + 0.35);
        group.add(orb);
      }
      return;
    }
    // Masonry rooftop penthouse / lantern volumes extrude vertically from eave to peak.
    if ((section.material === 'brick' || section.material === 'stone') && section.peak > section.eave + 0.01) {
      const shape = new THREE.Shape(outline.map(pt => new THREE.Vector2(...projectXY(pt))));
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: section.peak - section.eave, bevelEnabled: false });
      metricUVs(geometry);
      const tower = new THREE.Mesh(geometry, secMat);
      tower.position.z = section.eave;
      tower.castShadow = tower.receiveShadow = true;
      group.add(tower);
      return;
    }
    outline.forEach((a, i) => plane(section, a, outline[(i + 1) % outline.length]));
    const ridgeLength = distance(section.ridge[0], section.ridge[1]);
    if (ridgeLength > 0.05 && ridgeLength <= 26)
      cylinder(
        group,
        new THREE.Vector3(...projectXY(section.ridge[0]), section.peak + 0.08),
        new THREE.Vector3(...projectXY(section.ridge[1]), section.peak + 0.08),
        section.material === 'glass' ? 0.075 : 0.13,
        section.material === 'glass' ? bronze : secMat,
      );
    // Conical copper turret spire finial: slender bronze lightning rod & gilded brass orb.
    if (ridgeLength < 0.05 && outline.length >= 12 && section.peak - section.eave >= 5) {
      const apex = projectXY(section.ridge[0]);
      cylinder(
        group,
        new THREE.Vector3(apex[0], apex[1], section.peak - 0.15),
        new THREE.Vector3(apex[0], apex[1], section.peak + 2.8),
        0.065,
        bronze,
      );
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), brass);
      orb.position.set(apex[0], apex[1], section.peak + 0.35);
      orb.castShadow = true;
      group.add(orb);
      const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), brass);
      tipOrb.position.set(apex[0], apex[1], section.peak + 2.82);
      group.add(tipOrb);
    }
  });
  group.traverse(o => {
    if (o instanceof THREE.Mesh) o.userData.entityId = id;
  });
  return group;
}

/** Render OSM `building:part` architectural massing sub-volumes (towers, cantilevers, setbacks, wings). */
export function makeBuildingParts(
  parts: BuildingPart[],
  projectXY: ProjectXY,
  buildingId: string,
  materials: MaterialLibrary,
  maxZ?: number,
): THREE.Group {
  const group = new THREE.Group();
  group.userData.entityId = buildingId;
  group.userData.buildingParts = true;
  const trim = materials.solid('#6d7378');
  const addExtruded = (
    shape: THREE.Shape,
    depth: number,
    z: number,
    capMat: THREE.Material,
    sideMat?: THREE.Material,
  ) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    metricUVs(geo);
    if (!sideMat || sideMat === capMat) {
      const mesh = new THREE.Mesh(geo, capMat);
      mesh.position.z = z;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.entityId = buildingId;
      group.add(mesh);
      return;
    }
    // Split horizontal caps from vertical facades so procedural window rhythms appear only on wall sides.
    const n = geo.getAttribute('normal');
    const capIdx: number[] = [];
    const sideIdx: number[] = [];
    for (let i = 0; i < n.count; i += 3) {
      if (Math.abs(n.getZ(i)) > 0.5) capIdx.push(i, i + 1, i + 2);
      else sideIdx.push(i, i + 1, i + 2);
    }
    if (capIdx.length) {
      const capGeo = geo.clone().setIndex(capIdx);
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.position.z = z;
      capMesh.castShadow = capMesh.receiveShadow = true;
      capMesh.userData.entityId = buildingId;
      group.add(capMesh);
    }
    if (sideIdx.length) {
      const sideGeo = geo.clone().setIndex(sideIdx);
      const sideMesh = new THREE.Mesh(sideGeo, sideMat);
      sideMesh.position.z = z;
      sideMesh.castShadow = sideMesh.receiveShadow = true;
      sideMesh.userData.entityId = buildingId;
      group.add(sideMesh);
    }
    geo.dispose();
  };
  for (const part of parts) {
    if (maxZ !== undefined && part.base >= maxZ - 0.1) continue;
    const outline = openRing(part.footprint);
    if (outline.length < 3) continue;
    const effHeight = maxZ !== undefined ? Math.min(part.height, Math.max(0.2, maxZ - part.base)) : part.height;
    const shape = new THREE.Shape(outline.map(pt => new THREE.Vector2(...projectXY(pt))));
    const matKind = part.material ?? 'stone';
    const matColor = part.color ?? '#c8c4bc';
    const capMat = materials.get(matKind, matColor);
    const xs = outline.map(pt => pt[0]);
    const ys = outline.map(pt => pt[1]);
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    const sideMat = part.height >= 4.2 && span >= 12 ? materials.facade(matKind, matColor) : capMat;
    addExtruded(shape, effHeight, part.base, capMat, sideMat);
    if (maxZ === undefined || part.base + part.height <= maxZ + 0.05) {
      addExtruded(shape, 0.12, part.base + effHeight, trim);
    }
  }
  return group;
}

export function makeFixture(
  o: SiteObject,
  projectXY: ProjectXY,
  z: number,
  materials: MaterialLibrary,
  evening: boolean,
): THREE.Group {
  const group = new THREE.Group(),
    [x, y] = projectXY(o.position),
    direction = rotate([1, 0], o.rotation),
    along = projectXY([o.position[0] + direction[0], o.position[1] + direction[1]]);
  group.position.set(x, y, z + (o.baseHeight ?? 0));
  group.rotation.z = Math.atan2(along[1] - y, along[0] - x);
  const w = o.width,
    d = o.depth,
    h = o.height > 0.05 ? o.height : o.model === 'tree' ? 6.2 : o.model === 'shrub' ? 1.15 : 1.0,
    paint = o.material
      ? materials.get(o.material, o.color ?? '#f2f3ef')
      : materials.solid(o.color ?? '#ddd7c8', o.model === 'car' ? 0.3 : 0.72),
    wood = materials.get('oak', '#bca27e'),
    white = materials.solid('#f1eee6'),
    dark = materials.solid('#3b4240'),
    metal = materials.metal('#858e8c');
  if (o.model === 'bed') {
    box(group, w, d, 0.25, 0, 0, 0.12, wood);
    box(group, w - 0.05, d - 0.05, 0.22, 0, 0, 0.37, white);
    box(group, w - 0.1, d * 0.67, 0.06, 0, -d * 0.12, 0.59, paint);
    box(group, w, 0.09, 0.85, 0, d / 2, 0.06, wood);
    for (const px of w > 1.3 ? [-w * 0.24, w * 0.24] : [0]) {
      const pillow = box(group, w > 1.3 ? w * 0.4 : w * 0.8, 0.43, 0.12, px, d * 0.32, 0.59, white);
      pillow.rotation.z = 0.02;
    }
  } else if (o.model === 'sofa') {
    const bronzeLeg = materials.metal('#3d3833');
    // Subtle woven Scandinavian area rug + low oak coffee table anchoring the lounge island
    if (w >= 1.8) {
      box(group, w + 0.9, d + 1.4, 0.015, 0, -0.35, 0.005, materials.get('carpet', '#cfc9be'));
      box(group, w * 0.62, 0.62, 0.045, 0, -d / 2 - 0.56, 0.36, wood);
      for (const tx of [-w * 0.24, w * 0.24])
        for (const ty of [-0.22, 0.22]) box(group, 0.035, 0.035, 0.36, tx, -d / 2 - 0.56 + ty, 0, bronzeLeg);
    }
    for (const lx of [-w * 0.43, w * 0.43])
      for (const ly of [-d * 0.36, d * 0.36]) box(group, 0.045, 0.045, 0.12, lx, ly, 0, bronzeLeg);
    box(group, w, d, 0.34, 0, 0, 0.12, paint);
    box(group, w, 0.18, 0.68, 0, d * 0.4, 0.12, paint);
    for (const x of [-w * 0.45, w * 0.45]) box(group, 0.14, d, 0.6, x, 0, 0.12, paint);
    for (let i = 0; i < 3; i++)
      box(group, (w - 0.36) / 3 - 0.025, d * 0.68, 0.14, -(w - 0.36) / 3 + (i * (w - 0.36)) / 3, -0.04, 0.46, paint);
  } else if (o.model === 'dining') {
    const steel = materials.metal('#3c4045');
    const seatFabric = materials.solid('#6d747c', 0.85);
    box(group, w, d, 0.055, 0, 0, h, wood);
    // Architectural steel trestle legs with horizontal stretcher
    for (const x of [-w * 0.4, w * 0.4]) {
      for (const y of [-d * 0.36, d * 0.36]) box(group, 0.05, 0.05, h, x, y, 0, steel);
      box(group, 0.04, d * 0.72, 0.04, x, 0, 0.16, steel);
    }
    if (h > 0.6)
      for (const x of [-w * 0.3, w * 0.3])
        for (const y of [-1, 1]) {
          box(group, 0.42, 0.42, 0.06, x, y * (d / 2 + 0.36), 0.44, seatFabric);
          box(group, 0.42, 0.05, 0.4, x, y * (d / 2 + 0.56), 0.46, wood);
          for (const dx of [-0.16, 0.16]) box(group, 0.035, 0.3, 0.44, x + dx, y * (d / 2 + 0.36), 0, steel);
        }
  } else if (o.model === 'vitrine') {
    const bronze = materials.metal(o.color && o.material !== 'stone' ? o.color : '#4b443b');
    const isCylinder = h >= 2.0 && Math.abs(w - d) <= Math.max(w, d) * 0.35;
    if (isCylinder) {
      // Tall cylindrical architectural showcase vitrine (e.g. curved entrance display drums or museum cases)
      const r = Math.min(w, d) / 2;
      const plinthH = 0.28;
      const capH = 0.2;
      const glassH = Math.max(0.6, h - plinthH - capH);
      const baseMesh = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.04, r + 0.06, plinthH, 24), bronze);
      baseMesh.rotation.x = Math.PI / 2;
      baseMesh.position.z = plinthH / 2;
      group.add(baseMesh);
      const coreMat = materials.luminous('#f0dfbe', '#ffe2ad', evening ? 0.9 : 0.42);
      const coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.84, r * 0.84, glassH - 0.06, 20), coreMat);
      coreMesh.rotation.x = Math.PI / 2;
      coreMesh.position.z = plinthH + glassH / 2;
      group.add(coreMesh);
      const glassMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(r, r, glassH, 24, 1, true),
        materials.glass(evening, false),
      );
      glassMesh.rotation.x = Math.PI / 2;
      glassMesh.position.z = plinthH + glassH / 2;
      group.add(glassMesh);
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2 + Math.PI / 4;
        box(group, 0.045, 0.045, glassH, Math.cos(ang) * r, Math.sin(ang) * r, plinthH, bronze);
      }
      const capMesh = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.05, r + 0.04, capH, 24), bronze);
      capMesh.rotation.x = Math.PI / 2;
      capMesh.position.z = plinthH + glassH + capH / 2;
      group.add(capMesh);
    } else {
      // Rectangular glass-top retail / museum vitrine display island
      const baseH = h * 0.66;
      const topH = h - baseH;
      box(group, w - 0.08, d - 0.08, 0.1, 0, 0, 0, bronze);
      box(group, w, d, baseH - 0.1, 0, 0, 0.1, materials.get('stone', '#e3dcd0'));
      box(group, w + 0.02, d + 0.02, 0.03, 0, 0, baseH, bronze);
      box(group, w - 0.06, d - 0.06, topH - 0.03, 0, 0, baseH + 0.03, materials.glass(evening, false));
      for (const cx of [-w / 2 + 0.02, w / 2 - 0.02])
        for (const cy of [-d / 2 + 0.02, d / 2 - 0.02]) box(group, 0.03, 0.03, topH, cx, cy, baseH, bronze);
      box(group, w + 0.01, 0.03, 0.03, 0, -d / 2 + 0.02, h - 0.01, bronze);
      box(group, w + 0.01, 0.03, 0.03, 0, d / 2 - 0.02, h - 0.01, bronze);
    }
  } else if (o.model === 'cabinet' || o.model === 'counter') {
    box(group, w, d, h, 0, 0, 0, paint);
    const panels = Math.max(1, Math.round(w / 0.55));
    for (let i = 0; i < panels; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / panels;
      box(group, w / panels - 0.015, 0.025, h - 0.06, x, -d / 2 - 0.015, 0.03, paint);
      box(group, 0.018, 0.035, 0.18, x + (w / panels) * 0.32, -d / 2 - 0.045, h * 0.55, metal);
    }
    if (o.model === 'counter') box(group, w + 0.04, d + 0.035, 0.045, 0, 0, h, materials.get('tile', '#777b73'));
  } else if (o.model === 'toilet') {
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), white);
    bowl.scale.set(w, d * 0.8, 0.3);
    bowl.position.z = 0.35;
    group.add(bowl);
    box(group, w * 0.75, 0.15, 0.63, 0, d * 0.35, 0, white);
    box(group, w * 0.55, d * 0.5, 0.3, 0, 0, 0, white);
  } else if (o.model === 'basin') {
    box(group, w, d, h - 0.12, 0, 0, 0, wood);
    box(group, w + 0.04, d + 0.04, 0.1, 0, 0, h - 0.1, white);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 8), standard('#b6c3c2'));
    bowl.scale.set(1, 0.8, 0.15);
    bowl.position.z = h + 0.005;
    group.add(bowl);
    cylinder(group, new THREE.Vector3(0, d * 0.3, h), new THREE.Vector3(0, d * 0.3, h + 0.2), 0.022, metal);
  } else if (o.model === 'sauna') {
    for (let i = 0; i < 8; i++) box(group, w, 0.09, 0.06, 0, -d / 2 + (i * d) / 8, 0.48, wood);
    for (let i = 0; i < 5; i++) box(group, w, 0.095, 0.06, 0, d / 2 - 0.5 + i * 0.1, 0.98, wood);
    box(group, 0.3, 0.3, 0.6, w / 2 - 0.25, -d / 2 + 0.2, 0, dark);
  } else if (o.model === 'shower') {
    const glass = new THREE.MeshStandardMaterial({
      color: '#bbdbde',
      transparent: true,
      opacity: 0.22,
      roughness: 0.15,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    box(group, w, 0.025, h, 0, d / 2, 0, glass);
    box(group, 0.025, d, h, w / 2, 0, 0, glass);
    cylinder(
      group,
      new THREE.Vector3(-w * 0.35, d * 0.4, 0.4),
      new THREE.Vector3(-w * 0.35, d * 0.4, h - 0.1),
      0.015,
      metal,
    );
    box(group, 0.22, 0.18, 0.025, -w * 0.35, d * 0.25, h - 0.1, metal);
  } else if (o.model === 'tree' || o.model === 'shrub') {
    if (o.model === 'tree')
      cylinder(
        group,
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.1, 0, h * 0.68),
        Math.max(0.13, Math.min(0.28, w * 0.065)),
        materials.get('timber', '#6b513a'),
      );
    for (let i = 0; i < 9; i++) {
      const leaf = materials.shaded(
        materials.solid(i % 3 === 0 ? '#58764a' : i % 3 === 1 ? '#425f3b' : '#78945a', 0.95),
      );
      const geometry = new THREE.IcosahedronGeometry(1, 2);
      const vertices = geometry.getAttribute('position');
      const shades: number[] = [];
      for (let j = 0; j < vertices.count; j++) {
        const x = vertices.getX(j),
          y = vertices.getY(j),
          z = vertices.getZ(j);
        const r = 1 + Math.sin(x * 12 + i) * Math.sin(y * 9 - i) * Math.sin(z * 11) * 0.14;
        vertices.setXYZ(j, x * r, y * r, z * r);
        const shade = 0.66 + (z + 1) * 0.17;
        shades.push(shade, shade, shade);
      }
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, leaf);
      const t = i * 2.399;
      mesh.position.set(
        Math.cos(t) * w * 0.24,
        Math.sin(t) * d * 0.24,
        o.model === 'tree' ? h * 0.64 + (i % 3) * 0.35 : h * 0.45,
      );
      mesh.scale.set(w * 0.35, d * 0.35, o.model === 'tree' ? h * 0.28 : h * 0.55);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  } else if (o.model === 'lamp') {
    cylinder(group, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, h), 0.035, dark);
    box(group, 0.18, 0.18, 0.12, 0, 0, h - 0.15, materials.luminous('#f4dfae', '#ffcf79', evening ? 2 : 0.2));
    if (evening) {
      const light = new THREE.PointLight('#ffd197', 9, 5, 2);
      light.position.z = h;
      group.add(light);
    }
  } else if (o.model === 'car') {
    // A car is built along its long axis whichever of width and depth the author made the long one:
    // the garage draws its cars 4.5 wide and 1.85 deep, pointing down the bay. Local X is the
    // length from here on, +X the nose.
    //
    // The proportions are a European saloon's, which is what a Helsinki car park is full of: a long
    // bonnet, a short deck, and the glasshouse set well back over the rear axle. That set-back is
    // most of what makes a car read as a car rather than as a box with a smaller box on it — get it
    // wrong and you have drawn a van.
    const car = new THREE.Group();
    const L = Math.max(w, d),
      W = Math.min(w, d),
      H = Math.max(1.2, h);
    if (d > w) car.rotation.z = Math.PI / 2;
    group.add(car);
    const glass = materials.glass(evening);
    const trim = materials.solid('#23262a', 0.62); // grille, sills, the shadow under the car
    const chrome = materials.metal('#b3b8bc');
    const tail = materials.solid('#9c2f28', 0.42);
    // Heights, as fractions of the authored height so an odd one still builds a car.
    const clear = H * 0.09, // the air under the sills
      sill = H * 0.2, // where the painted flank starts
      bonnet = H * 0.63, // the nose: a saloon's bonnet sits well below its door tops
      belt = H * 0.73, // the shoulder: top of the doors, bottom of the glass
      roof = H * 0.98;
    // A 2.7 m wheelbase in a 4.5 m car — short overhangs, which is the other half of the look.
    const axle = L * 0.3,
      tyreR = H * 0.22,
      tyreW = W * 0.12;
    // The glasshouse, set back: the windscreen base sits just behind the front axle.
    const screenFoot = L * 0.1,
      backFoot = -L * 0.25,
      screenTop = L * 0.02,
      backTop = -L * 0.19;
    box(car, L - 0.3, W - 0.16, sill - clear, 0, 0, clear, trim);
    // The flank in bands. The whole length rises only to bonnet height; the shoulder — the top of
    // the doors — is a second band over the rear two thirds. That step is the saloon profile, and
    // it is what one full-length block gets wrong: carry the beltline forward over the wings and
    // you have drawn a van, whatever you then put on the roof.
    box(car, L - 0.5, W - 0.08, bonnet - sill, 0, 0, sill, paint);
    // The last hand's width at each end is drawn in, so the car does not end in a flat wall.
    for (const end of [-1, 1]) box(car, 0.3, W - 0.24, bonnet - sill - 0.04, end * (L / 2 - 0.14), 0, sill, paint);
    for (const end of [-1, 1]) box(car, 0.34, W - 0.15, bonnet - sill - 0.02, end * (L / 2 - 0.29), 0, sill, paint);
    box(car, L * 0.68, W, belt - (bonnet - 0.1), -L * 0.16, 0, bonnet - 0.1, paint);
    // Blistered arches over each axle, so the wheels stand in something.
    for (const x of [-axle, axle]) box(car, tyreR * 2.6, W + 0.05, H * 0.2, x, 0, H * 0.3, paint);
    // The bonnet, dropping a little toward the nose, and the boot lid a touch above the shoulder.
    const lid = box(car, L / 2 - screenFoot, W - 0.07, H * 0.05, (L / 2 + screenFoot) / 2, 0, bonnet - 0.03, paint);
    lid.rotation.y = 0.03;
    box(car, L / 2 + backFoot, W - 0.07, H * 0.05, (-L / 2 + backFoot) / 2, 0, belt - 0.02, paint);
    // Roof, narrower than the shoulder: a greenhouse that tapers is what stops the cabin reading as
    // a crate. The screens rake off it at each end.
    box(car, screenTop - backTop, W * 0.84, H * 0.05, (screenTop + backTop) / 2, 0, roof - H * 0.05, paint);
    for (const side of [-1, 1]) {
      const pane = box(
        car,
        screenFoot - backFoot,
        0.03,
        roof - belt,
        (screenFoot + backFoot) / 2,
        side * W * 0.43,
        belt,
        glass,
      );
      pane.rotation.x = side * 0.1; // tumblehome: the glass leans in at the top
    }
    const rake = (foot: number, top: number, material: THREE.Material) => {
      const rise = roof - belt,
        run = foot - top;
      const pane = box(
        car,
        0.03,
        W * 0.76,
        Math.hypot(rise, run),
        (foot + top) / 2,
        0,
        (belt + roof) / 2 - Math.hypot(rise, run) / 2,
        material,
      );
      // A windscreen leans BACK: its top is rearward of its foot, which for a +X nose is a negative
      // rotation about the width axis. The rear screen leans the other way by the same rule.
      pane.rotation.y = -Math.atan2(run, rise);
      return pane;
    };
    rake(screenFoot, screenTop, glass);
    rake(backFoot, backTop, glass);
    // Mirrors on the A-pillar, which is most of what a car's plan silhouette is.
    for (const side of [-1, 1]) box(car, 0.16, 0.1, 0.09, screenFoot - 0.1, side * (W / 2 + 0.04), belt - 0.06, trim);
    // Wheels: the axle runs across the car, so a cylinder's own Y axis is already the right way up.
    const tyre = new THREE.CylinderGeometry(tyreR, tyreR, tyreW, 20),
      rim = new THREE.CylinderGeometry(tyreR * 0.62, tyreR * 0.62, tyreW + 0.01, 14);
    for (const x of [-axle, axle])
      for (const y of [-1, 1]) {
        const at = y * (W / 2 - tyreW / 2 - 0.015);
        const wheel = new THREE.Mesh(tyre, dark);
        wheel.position.set(x, at, tyreR);
        car.add(wheel);
        const cap = new THREE.Mesh(rim, chrome);
        cap.position.set(x, at, tyreR);
        car.add(cap);
      }
    // The face: a grille between the headlamps, an intake under it, and lamps that wrap a little
    // way down the wing. Nothing here is fine detail — at eye level in a bay it is all you see.
    // Proud of the chamfer, or the drawn-in nose swallows every one of them.
    const nose = L / 2 + 0.03;
    box(car, 0.06, W * 0.42, H * 0.13, nose, 0, H * 0.37, trim);
    box(car, 0.06, W * 0.6, H * 0.09, nose - 0.01, 0, sill + 0.03, trim);
    const lens = materials.solid('#cfd3d0', 0.22);
    for (const y of [-1, 1]) {
      box(car, 0.07, W * 0.18, H * 0.06, nose - 0.01, y * W * 0.28, H * 0.51, lens);
      box(car, 0.07, W * 0.2, H * 0.07, -nose + 0.01, y * W * 0.27, H * 0.58, tail);
    }
    box(car, 0.05, W * 0.26, 0.11, -nose + 0.01, 0, H * 0.25, white);
  } else if (o.model === 'vent') {
    const radius = Math.min(w, d) * 0.4;
    const pipe = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, d * 0.1, h),
      new THREE.Vector3(0, -d * 0.45, h),
      new THREE.Vector3(0, -d * 0.7, h - radius),
      new THREE.Vector3(0, -d * 0.7, h - radius * 1.8),
    ]);
    const duct = new THREE.Mesh(new THREE.TubeGeometry(pipe, 16, radius, 14, false), materials.metal('#394f48'));
    group.add(duct);
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(radius * 0.94, 14), materials.solid('#172722'));
    mouth.position.set(0, -d * 0.7, h - radius * 1.8);
    mouth.rotation.x = Math.PI;
    group.add(mouth);
  } else if (o.model === 'chimney') {
    box(group, w, d, h, 0, 0, 0, materials.get('brick', o.color ?? '#c0b8a7'));
    box(group, w + 0.16, d + 0.16, 0.12, 0, 0, h, metal);
  } else if (o.model === 'canopy') {
    // Generic cantilevered architectural entrance marquee/canopy with stepped metal fascia,
    // metallic accent trim, and backlit coffered luminous ceiling soffit.
    // Local +X runs along the facade; local -Y projects outward over the street sidewalk.
    const fasciaMat = materials.metal(o.color ?? '#35312c');
    const crownMat = materials.metal('#544b42');
    const trimMat = materials.metal('#c7a45a');
    const glowMat = materials.luminous('#fff6e0', '#ffe7b6', evening ? 1.0 : 0.48);

    const canopyW = Math.max(w, 2.0);
    const canopyD = Math.max(d, 1.2);
    const hasBase = (o.baseHeight ?? 0) > 0.1;
    const soffitZ = hasBase ? 0 : h > 1.2 ? h : 0;
    const slabH = hasBase ? Math.max(0.22, Math.min(h, 0.85)) : h > 1.2 ? 0.38 : Math.max(0.22, h);
    const yMid = -canopyD / 2 + 0.28;
    const frontY = -canopyD + 0.28;

    // Main cantilevered fascia box, stepped crown cornice, and front/side trim band
    box(group, canopyW, canopyD, slabH, 0, yMid, soffitZ, fasciaMat);
    box(group, canopyW + 0.18, canopyD + 0.1, 0.08, 0, yMid - 0.04, soffitZ + slabH - 0.02, crownMat);
    box(group, canopyW + 0.06, 0.045, 0.06, 0, frontY - 0.02, soffitZ + slabH * 0.44, trimMat);
    for (const sx of [-canopyW / 2 - 0.02, canopyW / 2 + 0.02]) {
      box(group, 0.04, canopyD, 0.06, sx, yMid, soffitZ + slabH * 0.44, trimMat);
    }

    // Backlit coffered glass ceiling grid on the underside of the canopy
    const soffitW = Math.max(0.4, canopyW - 0.36);
    const soffitD = Math.max(0.4, canopyD - 0.36);
    box(group, soffitW, soffitD, 0.03, 0, yMid + 0.04, soffitZ - 0.02, glowMat);
    const cols = Math.max(3, Math.round(soffitW / 1.15));
    const rows = Math.max(2, Math.round(soffitD / 1.05));
    for (let c = 0; c <= cols; c++) {
      const rx = -soffitW / 2 + (c / cols) * soffitW;
      box(group, 0.055, soffitD + 0.02, 0.05, rx, yMid + 0.04, soffitZ - 0.04, fasciaMat);
    }
    for (let r = 0; r <= rows; r++) {
      const ry = yMid + 0.04 - soffitD / 2 + (r / rows) * soffitD;
      box(group, soffitW + 0.02, 0.055, 0.05, 0, ry, soffitZ - 0.04, fasciaMat);
    }
  } else if (o.model === 'sign') {
    // Generic architectural illuminated fascia or facade sign.
    // Displays `o.name` literally: vertical stacked lettering when height > width * 1.4, horizontal otherwise.
    // Local -Y faces outward toward the street/viewer.
    const text = (o.name || 'SIGN').trim().toUpperCase();
    const vertical = h > w * 1.4;
    const railMat = materials.metal('#36322d');
    const letterColor = o.color ?? '#f7f5ef';
    const mat = architecturalSignMaterial(text, vertical, letterColor, evening, materials);
    if (vertical) {
      box(group, Math.min(0.14, w * 0.14), Math.max(0.1, d), h + 0.14, 0, d * 0.35, -0.07, railMat);
    } else {
      box(group, w + 0.16, Math.max(0.08, d), 0.08, 0, d * 0.25, 0, railMat);
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    face.rotation.x = Math.PI / 2;
    face.position.set(0, -d * 0.25, h / 2 + (vertical ? 0 : 0.04));
    group.add(face);
  } else if (o.model === 'clock') {
    // Generic architectural double-sided suspended/mounted clock (square metal casing, luminous round dial).
    // Local -Y and +Y carry illuminated clock faces; top suspension stem links cleanly into an overhead canopy.
    const housingMat = materials.metal(o.color ?? '#2f2c28');
    const trimMat = materials.metal('#c7a45a');
    const dialMat = materials.luminous('#faf6ec', '#fff3d6', evening ? 1.0 : 0.45);
    const cw = Math.max(0.45, w);
    const cd = Math.max(0.22, d);
    const ch = Math.max(0.45, h);
    const dialR = Math.min(cw, ch) * 0.42;
    const cz = ch / 2;
    // Square dark-metal clock casing & overhead mounting stem
    box(group, cw, cd, ch, 0, 0, 0, housingMat);
    box(group, cw + 0.05, cd + 0.03, 0.05, 0, 0, ch - 0.02, trimMat);
    box(group, cw + 0.05, cd + 0.03, 0.05, 0, 0, -0.02, trimMat);
    cylinder(group, new THREE.Vector3(0, 0, ch), new THREE.Vector3(0, 0, ch + 0.36), 0.045, housingMat, 8);
    // Double-sided illuminated circular dial, bezel, hands & hour indices
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(dialR + 0.04, dialR + 0.04, cd + 0.03, 24), trimMat);
    bezel.position.z = cz;
    group.add(bezel);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(dialR, dialR, cd + 0.05, 24), dialMat);
    dial.position.z = cz;
    group.add(dial);
    for (const signY of [-1, 1]) {
      const fy = signY * (cd / 2 + 0.03);
      const hourHand = box(group, 0.038, 0.016, dialR * 0.52, -dialR * 0.14, fy, cz, dark);
      hourHand.rotation.y = 0.85;
      const minHand = box(group, 0.028, 0.016, dialR * 0.72, dialR * 0.15, fy, cz, dark);
      minHand.rotation.y = -0.82;
      for (const [mx, mz, mw, mh] of [
        [0, dialR * 0.78, 0.026, 0.075],
        [0, -dialR * 0.78, 0.026, 0.075],
        [dialR * 0.78, 0, 0.075, 0.026],
        [-dialR * 0.78, 0, 0.075, 0.026],
      ]) {
        box(group, mw, 0.014, mh, mx, fy, cz + mz - mh / 2, dark);
      }
    }
  } else if (o.model === 'column') {
    // Generic architectural structural column/pier: dark plinth, honed shaft, slim capital collar.
    const plinth = materials.metal('#4c4740');
    box(group, w + 0.08, d + 0.08, 0.24, 0, 0, 0, plinth);
    box(group, w, d, Math.max(0.1, h - 0.36), 0, 0, 0.24, paint);
    box(group, w + 0.06, d + 0.06, 0.12, 0, 0, h - 0.12, plinth);
  } else box(group, w, d, h, 0, 0, 0, paint);
  group.traverse(child => {
    if (child instanceof THREE.Mesh) {
      child.userData.entityId = o.id;
      child.castShadow = true;
      child.receiveShadow = true;
    }
  });
  return group;
}

const signMaterials = new Map<string, THREE.Material>();

/** Cached generic architectural illuminated lettering panel for `fixture sign` objects. */
function architecturalSignMaterial(
  text: string,
  vertical: boolean,
  color: string,
  evening: boolean,
  materials: MaterialLibrary,
): THREE.Material {
  const key = `${text}|${vertical ? 'v' : 'h'}|${color}|${evening ? 1 : 0}`;
  const cached = signMaterials.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') {
    return materials.luminous(color, '#fff5de', evening ? 0.95 : 0.3);
  }
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? 160 : 1024;
  canvas.height = vertical ? 1024 : 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return materials.luminous(color, '#fff5de', evening ? 0.95 : 0.3);

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const chars = [...text];
  if (vertical) {
    const step = canvas.height / Math.max(1, chars.length);
    const fontSize = Math.min(92, Math.floor(step * 0.82));
    ctx.font = `700 ${fontSize}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    chars.forEach((ch, idx) => {
      const cy = step * (idx + 0.5);
      ctx.lineWidth = Math.max(6, fontSize * 0.12);
      ctx.strokeStyle = 'rgba(34, 29, 25, 0.9)';
      ctx.strokeText(ch, canvas.width / 2, cy);
      ctx.fillStyle = evening ? '#fff9ea' : color;
      ctx.fillText(ch, canvas.width / 2, cy);
    });
  } else {
    const padX = 44;
    const step = (canvas.width - padX * 2) / Math.max(1, chars.length);
    const fontSize = Math.min(114, Math.floor(step * 1.08));
    ctx.font = `700 ${fontSize}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    chars.forEach((ch, idx) => {
      const cx = padX + step * (idx + 0.5);
      ctx.lineWidth = Math.max(8, fontSize * 0.11);
      ctx.strokeStyle = 'rgba(34, 29, 25, 0.9)';
      ctx.strokeText(ch, cx, canvas.height / 2 + 4);
      ctx.fillStyle = evening ? '#fff9ea' : color;
      ctx.fillText(ch, cx, canvas.height / 2 + 4);
    });
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.35,
    metalness: 0.1,
    emissive: new THREE.Color(evening ? '#fff2d2' : color),
    emissiveMap: texture,
    emissiveIntensity: evening ? 0.95 : 0.28,
  });
  mat.userData.shared = true;
  signMaterials.set(key, mat);
  return mat;
}
