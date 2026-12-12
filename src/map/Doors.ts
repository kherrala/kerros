import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { SiteObject } from '../model/types';
import type { MaterialLibrary } from './materials';
import { metricUVs } from './surfaces';

/** Local metres: X along the opening, Y toward side A, Z up. Hardware moves with its leaf. */
export function makeDoor(
  door: SiteObject,
  wallDepth: number,
  height: number,
  materials: MaterialLibrary,
  evening = false,
  walk = false,
) {
  const frame = new THREE.Group(),
    width = door.width,
    side = door.doorSwing ?? 1;
  const dtype = door.doorType ?? 'hinged';
  const isCommercial = dtype === 'storefront' || dtype === 'revolving' || dtype === 'vestibule' || dtype === 'arch';
  const wood = materials.get('veneer', door.color ?? '#cab69a');
  const trim = isCommercial ? materials.metal(door.color ?? '#3b352f') : materials.get('plaster', '#e1ded5'),
    metal = materials.metal(isCommercial ? '#c7a45a' : '#aab0b2');
  const dark = materials.solid('#414448'),
    inset = materials.get('veneer', door.color ?? '#c0aa8d');
  const box = (
    parent: THREE.Group,
    w: number,
    d: number,
    h: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
  ) => {
    if (w <= 0 || d <= 0 || h <= 0) return;
    const geometry = new THREE.BoxGeometry(w, d, h);
    geometry.translate(x, y, z);
    metricUVs(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData.entityId = door.id;
    parent.add(mesh);
  };

  if (dtype === 'revolving') {
    // Architectural cylindrical glass-and-metal revolving entrance door with 4 rotating glazed wings
    const bronze = trim;
    const bronzeAccent = materials.metal('#544b42');
    const glass = materials.glass(evening, false, walk);
    const glowMat = materials.luminous('#fff6e2', '#ffe6b8', evening ? 0.95 : 0.42);
    const doorH = Math.min(height - 0.14, 2.7);
    const r = Math.max(0.92, Math.min(width * 0.44, 1.48));
    const drumDiam = r * 2;
    const jambW = 0.09;
    const innerW = Math.max(drumDiam, width - jambW * 2);

    // Outer portal jambs, head casing, brushed-brass threshold, and optional transom/sidelights
    for (const sign of [-1, 1]) {
      box(frame, jambW, wallDepth + 0.04, height, sign * (width / 2 - jambW / 2), 0, height / 2, bronze);
      for (const face of [-1, 1])
        box(
          frame,
          0.1,
          0.035,
          height + 0.04,
          sign * (width / 2 + 0.01),
          face * (wallDepth / 2 + 0.018),
          (height + 0.04) / 2,
          bronzeAccent,
        );
    }
    box(frame, width, wallDepth + 0.04, 0.1, 0, 0, height - 0.05, bronze);
    box(frame, width + 0.04, wallDepth + 0.08, 0.024, 0, 0, 0.012, metal);
    if (height - doorH > 0.35) {
      const th = height - doorH - 0.1;
      box(frame, innerW, wallDepth * 0.45, 0.09, 0, 0, doorH + 0.045, bronze);
      box(frame, innerW - 0.02, 0.03, Math.max(0.1, th - 0.08), 0, 0, doorH + 0.09 + (th - 0.08) / 2, glass);
    }
    const sideW = (innerW - drumDiam) / 2;
    if (sideW > 0.22) {
      for (const sign of [-1, 1]) {
        const sx = sign * (r + sideW / 2);
        box(frame, 0.065, wallDepth * 0.45, doorH, sign * r, 0, doorH / 2, bronze);
        box(frame, sideW - 0.04, 0.03, doorH - 0.32, sx, 0, 0.24 + (doorH - 0.32) / 2, glass);
        box(frame, sideW, 0.06, 0.24, sx, 0, 0.12, bronze);
      }
    }

    // Curved glass outer drum walls on left (-X) and right (+X) sides, open front/back for entry
    const arcSpan = Math.PI * 0.56;
    for (const startAngle of [-arcSpan / 2, Math.PI - arcSpan / 2]) {
      const cylGeo = new THREE.CylinderGeometry(r, r, doorH - 0.18, 16, 1, true, startAngle, arcSpan);
      cylGeo.rotateX(Math.PI / 2);
      cylGeo.translate(0, 0, 0.12 + (doorH - 0.18) / 2);
      const cyl = new THREE.Mesh(cylGeo, glass);
      cyl.userData.entityId = door.id;
      frame.add(cyl);
      for (const zBand of [0.06, doorH - 0.06]) {
        const ringGeo = new THREE.CylinderGeometry(r + 0.025, r + 0.025, 0.12, 16, 1, true, startAngle, arcSpan);
        ringGeo.rotateX(Math.PI / 2);
        ringGeo.translate(0, 0, zBand);
        const ringMesh = new THREE.Mesh(ringGeo, bronze);
        ringMesh.userData.entityId = door.id;
        frame.add(ringMesh);
      }
      for (const edgeA of [startAngle, startAngle + arcSpan]) {
        box(frame, 0.06, 0.06, doorH, Math.sin(edgeA) * r, -Math.cos(edgeA) * r, doorH / 2, bronze);
      }
    }
    // Cylindrical drum crown cap & luminous interior ceiling disc
    const capGeo = new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.22, 24);
    capGeo.rotateX(Math.PI / 2);
    capGeo.translate(0, 0, doorH + 0.08);
    const cap = new THREE.Mesh(capGeo, bronze);
    cap.castShadow = cap.receiveShadow = true;
    cap.userData.entityId = door.id;
    frame.add(cap);
    const ceilGeo = new THREE.CylinderGeometry(r - 0.06, r - 0.06, 0.03, 20);
    ceilGeo.rotateX(Math.PI / 2);
    ceilGeo.translate(0, 0, doorH - 0.04);
    const ceil = new THREE.Mesh(ceilGeo, glowMat);
    ceil.userData.entityId = door.id;
    frame.add(ceil);

    // Central rotating 4-wing glazed rotor
    const rotorGroup = new THREE.Group();
    const rotorPivot = new THREE.Group();
    rotorGroup.add(rotorPivot);
    const spindleGeo = new THREE.CylinderGeometry(0.085, 0.085, doorH, 12);
    spindleGeo.rotateX(Math.PI / 2);
    spindleGeo.translate(0, 0, doorH / 2);
    const spindle = new THREE.Mesh(spindleGeo, metal);
    spindle.userData.entityId = door.id;
    rotorPivot.add(spindle);
    const wingLen = r - 0.12;
    const wingH = doorH - 0.14;
    for (let wIdx = 0; wIdx < 4; wIdx++) {
      const wg = new THREE.Group();
      wg.rotation.z = (wIdx * Math.PI) / 2 + Math.PI / 4;
      box(wg, wingLen, 0.022, wingH - 0.28, 0.08 + wingLen / 2, 0, 0.22 + (wingH - 0.28) / 2, glass);
      box(wg, wingLen, 0.048, 0.18, 0.08 + wingLen / 2, 0, 0.11, bronze);
      box(wg, wingLen, 0.048, 0.075, 0.08 + wingLen / 2, 0, wingH + 0.02, bronze);
      box(wg, 0.055, 0.048, wingH, 0.08 + wingLen - 0.025, 0, 0.04 + wingH / 2, bronze);
      box(wg, wingLen * 0.72, 0.065, 0.038, 0.14 + wingLen * 0.36, 0, 1.04, metal);
      wg.updateMatrixWorld(true);
      rotorPivot.add(wg);
    }
    rotorGroup.traverse(child => {
      if (child instanceof THREE.Mesh) child.userData.entityId = door.id;
    });
    rotorGroup.userData.doorType = 'revolving';
    rotorGroup.userData.entityId = door.id;
    return {
      frame,
      panels: [
        {
          group: rotorGroup,
          setOpen: (value: number) => {
            rotorPivot.rotation.z = value * (Math.PI / 2);
          },
        },
      ],
    };
  }

  if (dtype === 'arch') {
    // Classical open masonry/stone arched portal with molded pilasters, impost blocks, arch ring & keystone
    const stone = materials.get('stone', door.color ?? '#c9bea9');
    const stoneDark = materials.get('stone', '#9a907f');
    const jambW = Math.min(0.24, width * 0.09);
    const innerW = Math.max(0.6, width - jambW * 2);
    const archR = Math.min(innerW / 2, height * 0.42);
    const springZ = Math.max(height * 0.54, height - archR - 0.12);
    const archDepth = wallDepth + 0.1;

    // Molded vertical jamb pilasters, base plinths & impost capitals
    for (const sign of [-1, 1]) {
      const px = sign * (width / 2 - jambW / 2);
      box(frame, jambW, archDepth, springZ, px, 0, springZ / 2, stone);
      box(frame, jambW + 0.08, archDepth + 0.06, 0.28, px, 0, 0.14, stoneDark);
      box(frame, jambW + 0.12, archDepth + 0.08, 0.14, px, 0, springZ - 0.05, stoneDark);
    }
    // Semicircular/segmental arch voussoir segments spanning from -innerW/2 to +innerW/2
    const segs = 12;
    const bandT = Math.min(0.26, jambW + 0.04);
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI;
      const a1 = ((i + 1) / segs) * Math.PI;
      const am = (a0 + a1) / 2;
      const segLen = (innerW / 2) * (Math.PI / segs) + 0.06;
      const vx = Math.cos(am) * (innerW / 2 + bandT * 0.32);
      const vz = springZ + Math.sin(am) * (archR + bandT * 0.32);
      const vGeo = new THREE.BoxGeometry(segLen, archDepth, bandT);
      vGeo.rotateY(-(am - Math.PI / 2));
      vGeo.translate(vx, 0, vz);
      metricUVs(vGeo);
      const vMesh = new THREE.Mesh(vGeo, i % 2 === 0 ? stone : stoneDark);
      vMesh.castShadow = vMesh.receiveShadow = true;
      vMesh.userData.entityId = door.id;
      frame.add(vMesh);
    }
    // Proud architectural keystone at the crown of the arch + brushed metal sill
    box(frame, 0.24, archDepth + 0.08, bandT + 0.14, 0, 0, springZ + archR + bandT * 0.35, stoneDark);
    box(frame, width + 0.04, wallDepth + 0.08, 0.022, 0, 0, 0.011, metal);
    return { frame, panels: [] };
  }

  if (dtype === 'vestibule') {
    // Recessed commercial glass entrance vestibule with deep return walls, backlit coffered ceiling,
    // glazed transom & bi-parting automatic sliding bronze-and-glass doors
    const bronze = trim;
    const bronzeAccent = materials.metal('#544b42');
    const glass = materials.glass(evening, false, walk);
    const glowMat = materials.luminous('#fff6e0', '#ffe7b6', evening ? 0.95 : 0.5);
    const jambW = 0.11;
    const doorH = Math.min(height - 0.12, 2.75);
    const innerW = Math.max(1.4, width - jambW * 2);
    const recessD = Math.max(1.2, Math.min(2.1, width * 0.26));
    const recessDir = -side; // steps inward from the facade face
    const backY = recessDir * (wallDepth / 2 + recessD);
    const midY = recessDir * (wallDepth / 2 + recessD / 2);

    // Outer bronze portal frame flush with facade
    for (const sign of [-1, 1]) {
      box(frame, jambW, wallDepth + 0.04, height, sign * (width / 2 - jambW / 2), 0, height / 2, bronze);
      for (const face of [-1, 1])
        box(
          frame,
          0.11,
          0.04,
          height + 0.05,
          sign * (width / 2 + 0.01),
          face * (wallDepth / 2 + 0.02),
          (height + 0.05) / 2,
          bronzeAccent,
        );
      // Deep recessed side alcove return walls with warm glazed showcase panels
      box(frame, 0.12, recessD, height, sign * (width / 2 - 0.06), midY, height / 2, bronze);
      box(frame, 0.03, recessD - 0.24, doorH - 0.35, sign * (width / 2 - 0.13), midY, 0.28 + (doorH - 0.35) / 2, glass);
    }
    box(frame, width, wallDepth + 0.04, 0.12, 0, 0, height - 0.06, bronze);
    // Backlit recessed vestibule ceiling soffit + threshold floor plate
    box(frame, width, recessD + wallDepth, 0.1, 0, midY * 0.85, height - 0.05, bronze);
    box(frame, innerW - 0.1, recessD - 0.12, 0.03, 0, midY, doorH + 0.08, glowMat);
    box(frame, width + 0.04, recessD + wallDepth + 0.08, 0.024, 0, midY * 0.85, 0.012, metal);

    // Back recessed glazed vestibule wall: flanking sidelights, transom & central bi-parting sliding doors
    const slideSpan = Math.min(innerW * 0.56, 3.2);
    const sideW = (innerW - slideSpan) / 2;
    if (height - doorH > 0.3) {
      const th = height - doorH - 0.08;
      box(frame, innerW, 0.09, 0.09, 0, backY, doorH + 0.045, bronze);
      box(frame, innerW - 0.04, 0.028, Math.max(0.1, th - 0.06), 0, backY, doorH + 0.09 + (th - 0.06) / 2, glass);
    }
    if (sideW > 0.18) {
      for (const sign of [-1, 1]) {
        const sx = sign * (slideSpan / 2 + sideW / 2);
        box(frame, 0.07, 0.09, doorH, sign * (slideSpan / 2), backY, doorH / 2, bronze);
        box(frame, sideW - 0.06, 0.028, doorH - 0.32, sx, backY, 0.26 + (doorH - 0.32) / 2, glass);
        box(frame, sideW, 0.065, 0.24, sx, backY, 0.12, bronze);
      }
    }
    // Bi-parting automatic glazed sliding doors at the back of the vestibule
    const leafW = slideSpan / 2 - 0.02;
    const lh = doorH - 0.05;
    const panels: { group: THREE.Group; setOpen: (value: number) => void }[] = [];
    for (const sign of [-1, 1]) {
      const group = new THREE.Group();
      const pivot = new THREE.Group();
      group.add(pivot);
      pivot.position.set(sign * (leafW / 2 + 0.01), backY - recessDir * 0.05, 0);
      const stile = 0.075;
      box(pivot, stile, 0.05, lh, -leafW / 2 + stile / 2, 0, 0.025 + lh / 2, bronze);
      box(pivot, stile, 0.05, lh, leafW / 2 - stile / 2, 0, 0.025 + lh / 2, bronze);
      box(pivot, leafW - stile * 2, 0.05, 0.09, 0, 0, 0.025 + lh - 0.045, bronze);
      box(pivot, leafW - stile * 2, 0.05, 0.26, 0, 0, 0.155, bronze);
      box(pivot, leafW - stile * 2 + 0.01, 0.024, lh - 0.35, 0, 0, 0.285 + (lh - 0.35) / 2, glass);
      box(pivot, leafW * 0.65, 0.065, 0.038, 0, 0, 1.04, metal);
      mergeParts(pivot);
      group.traverse(child => {
        if (child instanceof THREE.Mesh) child.userData.entityId = door.id;
      });
      group.userData.doorType = 'vestibule';
      group.userData.entityId = door.id;
      panels.push({
        group,
        setOpen: value => {
          pivot.position.x = sign * (leafW / 2 + 0.01 + leafW * 0.88 * value);
        },
      });
    }
    return { frame, panels };
  }

  if (dtype === 'storefront') {
    // Architectural bronze-and-glass department store entrance portal: deep patinated bronze casing,
    // brushed-brass threshold, glazed transom band, multi-bay bronze-framed glass doors, and tall
    // vertical brass architectural pull handles.
    const bronze = trim;
    const bronzeAccent = materials.metal('#544b42');
    const glass = materials.glass(evening, false, walk);
    const jambW = 0.09;
    const doorH = Math.min(height - 0.1, 2.75);
    const hasTransom = height - doorH > 0.35;
    const innerW = Math.max(0.8, width - jambW * 2);
    const bayCount = width >= 5.2 ? 4 : width >= 3.4 ? 3 : 2;
    const bayW = innerW / bayCount;

    // Deep recessed dark-bronze portal jambs, head casing, outer reveal trim & brushed-brass sill
    for (const sign of [-1, 1]) {
      box(frame, jambW, wallDepth + 0.04, height, sign * (width / 2 - jambW / 2), 0, height / 2, bronze);
      for (const face of [-1, 1])
        box(
          frame,
          0.1,
          0.035,
          height + 0.05,
          sign * (width / 2 + 0.01),
          face * (wallDepth / 2 + 0.018),
          (height + 0.05) / 2,
          bronzeAccent,
        );
    }
    box(frame, width, wallDepth + 0.04, 0.1, 0, 0, height - 0.05, bronze);
    for (const face of [-1, 1])
      box(frame, width + 0.14, 0.035, 0.1, 0, face * (wallDepth / 2 + 0.018), height + 0.01, bronzeAccent);
    box(frame, width + 0.02, wallDepth + 0.08, 0.024, 0, 0, 0.012, metal);

    // Glazed transom header above the main bronze-and-glass doors
    if (hasTransom) {
      const transomH = height - doorH - 0.1;
      box(frame, innerW, wallDepth * 0.45, 0.09, 0, 0, doorH + 0.045, bronze);
      box(
        frame,
        innerW - 0.02,
        0.035,
        Math.max(0.1, transomH - 0.08),
        0,
        0,
        doorH + 0.09 + (transomH - 0.08) / 2,
        glass,
      );
      for (let i = 1; i < bayCount; i++) {
        const mx = -innerW / 2 + i * bayW;
        box(frame, 0.065, wallDepth * 0.35, transomH, mx, 0, doorH + transomH / 2, bronze);
      }
    }

    // Helper to build a single bronze-and-glass entrance leaf (animated or flanking vestibule door)
    const addGlazedLeaf = (parent: THREE.Group, cx: number, lw: number, lh: number, handleSide: number) => {
      const stile = 0.085;
      const topRail = 0.09;
      const kickH = 0.28;
      const bottom = 0.025;
      const glassW = Math.max(0.2, lw - stile * 2);
      const glassH = Math.max(0.3, lh - topRail - kickH);
      // Left & right vertical stiles, top rail, deep bronze kick plate & mid push rail
      box(parent, stile, 0.055, lh, cx - lw / 2 + stile / 2, 0, bottom + lh / 2, bronze);
      box(parent, stile, 0.055, lh, cx + lw / 2 - stile / 2, 0, bottom + lh / 2, bronze);
      box(parent, glassW, 0.055, topRail, cx, 0, bottom + lh - topRail / 2, bronze);
      box(parent, glassW, 0.055, kickH, cx, 0, bottom + kickH / 2, bronze);
      box(parent, glassW, 0.045, 0.05, cx, 0, bottom + 1.04, bronzeAccent);
      // Recessed warm architectural glass glazing pane
      box(parent, glassW + 0.01, 0.024, glassH + 0.01, cx, 0, bottom + kickH + glassH / 2, glass);
      // Tall brushed-brass vertical architectural pull handles on both faces
      const hx = cx + handleSide * (lw / 2 - stile - 0.065);
      for (const face of [-1, 1]) {
        box(parent, 0.026, 0.026, 0.68, hx, face * 0.068, bottom + 1.08, metal);
        box(parent, 0.024, 0.048, 0.024, hx, face * 0.042, bottom + 1.34, metal);
        box(parent, 0.024, 0.048, 0.024, hx, face * 0.042, bottom + 0.82, metal);
      }
    };

    const activeStart = Math.floor((bayCount - 2) / 2);
    const activeEnd = activeStart + 1;
    const panels: { group: THREE.Group; setOpen: (value: number) => void }[] = [];

    for (let i = 0; i < bayCount; i++) {
      const bayLeft = -innerW / 2 + i * bayW;
      const bayRight = bayLeft + bayW;
      const bayCenter = (bayLeft + bayRight) / 2;
      // Slim bronze mullion separating flanking bays from active entrance pair
      if (i > 0 && i !== activeEnd) {
        box(frame, 0.065, wallDepth * 0.42, doorH, bayLeft, 0, doorH / 2, bronze);
      }
      if (i === activeStart || i === activeEnd) {
        const isLeft = i === activeStart;
        const hand = isLeft ? 1 : -1;
        const leafW = bayW - 0.045;
        const lh = doorH - 0.045;
        const group = new THREE.Group();
        const pivot = new THREE.Group();
        group.add(pivot);
        pivot.position.x = isLeft ? bayLeft + 0.02 : bayRight - 0.02;
        addGlazedLeaf(pivot, hand * (leafW / 2), leafW, lh, hand);
        mergeParts(pivot);
        group.traverse(child => {
          if (child instanceof THREE.Mesh) child.userData.entityId = door.id;
        });
        group.userData.doorType = 'storefront';
        group.userData.entityId = door.id;
        panels.push({
          group,
          setOpen: value => {
            pivot.rotation.z = side * hand * THREE.MathUtils.degToRad(72) * value;
          },
        });
      } else {
        // Flanking glazed vestibule door bay (matches active doors seamlessly)
        const handleSide = i < activeStart ? 1 : -1;
        addGlazedLeaf(frame, bayCenter, bayW - 0.05, doorH - 0.045, handleSide);
      }
    }
    return { frame, panels };
  }
  // Recessed jambs and architraves on both sides, with a metal threshold at floor level.
  for (const sign of [-1, 1]) {
    box(frame, 0.035, wallDepth + 0.025, height, sign * (width / 2 - 0.0175), 0, height / 2, trim);
    for (const face of [-1, 1])
      box(
        frame,
        0.07,
        0.025,
        height + 0.035,
        sign * (width / 2 + 0.005),
        face * (wallDepth / 2 + 0.012),
        (height + 0.035) / 2,
        trim,
      );
  }
  box(frame, width, wallDepth + 0.025, 0.035, 0, 0, height - 0.0175, trim);
  for (const face of [-1, 1]) box(frame, width + 0.08, 0.025, 0.07, 0, face * (wallDepth / 2 + 0.012), height, trim);
  box(frame, width, wallDepth + 0.04, 0.012, 0, 0, 0.006, metal);

  const panels: { group: THREE.Group; setOpen: (value: number) => void }[] = [];
  const sliding = door.doorType === 'sliding',
    double = door.doorType === 'double';
  const travel = door.doorHinge === 'right' ? 1 : -1;
  const leafWidth = (double ? width / 2 : width) - (double ? 0.025 : 0.045);
  for (let i = 0; i < (double ? 2 : 1); i++) {
    const hand = double ? (i ? -1 : 1) : door.doorHinge === 'right' ? -1 : 1;
    const group = new THREE.Group(),
      pivot = new THREE.Group();
    group.add(pivot);
    pivot.position.x = sliding ? 0 : (-hand * width) / 2;
    pivot.position.y = sliding ? side * (wallDepth / 2 + 0.045) : 0;
    const x = sliding ? 0 : hand * (leafWidth / 2 + 0.025),
      h = height - 0.06,
      bottom = 0.02;
    box(pivot, leafWidth, 0.045, h, x, 0, bottom + h / 2, wood);
    // A shallow inset panel, narrow stile borders and a kick plate give depth at eye level.
    for (const face of [-1, 1]) {
      box(
        pivot,
        Math.max(0.1, leafWidth - 0.16),
        0.006,
        Math.max(0.2, h - 0.38),
        x,
        face * 0.025,
        bottom + h / 2 + 0.03,
        inset,
      );
      box(pivot, Math.max(0.1, leafWidth - 0.1), 0.008, 0.13, x, face * 0.027, 0.13, metal);
      const latch = x + (sliding ? -travel : hand) * (leafWidth / 2 - 0.09);
      if (sliding) {
        box(pivot, 0.026, 0.035, 0.3, latch, face * 0.047, 1.03, metal);
      } else {
        box(pivot, 0.052, 0.012, 0.12, latch, face * 0.033, 1.03, metal);
        box(pivot, 0.11, 0.024, 0.021, latch - hand * 0.035, face * 0.067, 1.06, metal);
        box(pivot, 0.017, 0.012, 0.028, latch, face * 0.042, 1.0, dark);
      }
    }
    if (!sliding) for (const z of [0.25, h / 2, h - 0.22]) box(pivot, 0.025, 0.058, 0.09, hand * 0.025, 0, z, metal);
    mergeParts(pivot);
    group.traverse(child => {
      if (child instanceof THREE.Mesh) child.userData.entityId = door.id;
    });
    group.userData.doorType = door.doorType ?? 'hinged';
    group.userData.entityId = door.id;
    panels.push({
      group,
      setOpen: value => {
        if (sliding) pivot.position.x = travel * (width + 0.03) * value;
        else pivot.rotation.z = side * hand * THREE.MathUtils.degToRad(72) * value;
      },
    });
  }
  if (sliding) {
    const y = side * (wallDepth / 2 + 0.065);
    box(frame, width * 2 + 0.12, 0.05, 0.065, (travel * width) / 2, y, height + 0.12, metal);
    for (const x of [-width / 2, width / 2, travel * width]) box(frame, 0.045, 0.08, 0.13, x, y, height + 0.1, dark);
  }
  return { frame, panels };
}

/** Each articulated leaf costs one draw per finish, rather than one per handle or trim strip. */
function mergeParts(group: THREE.Group) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const child of [...group.children]) {
    const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    const list = buckets.get(mesh.material) ?? [];
    list.push(mesh.geometry);
    buckets.set(mesh.material, list);
    group.remove(mesh);
  }
  for (const [material, parts] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    parts.forEach(p => p.dispose());
  }
}
