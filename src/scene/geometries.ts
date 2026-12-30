import * as THREE from 'three';
import { GEAR_MODULE, getPitchRadius } from '../sim/types';

const gearGeoCache = new Map<string, THREE.ExtrudeGeometry>();

/**
 * Generates a high-craft procedural 3D horological involute spur gear with
 * watchmaker spoke cutouts, chamfered bevels, and central arbor bore.
 */
export function getInvoluteGearGeometry(
  teeth: number,
  thickness = 0.14,
  spoked = true,
): THREE.ExtrudeGeometry {
  const key = `gear-${teeth}-${thickness.toFixed(2)}-${spoked ? 's' : 'd'}`;
  const cached = gearGeoCache.get(key);
  if (cached) return cached;

  const pitchR = getPitchRadius(teeth);
  const addendum = GEAR_MODULE * 0.92;
  const dedendum = GEAR_MODULE * 1.12;
  const outerR = pitchR + addendum;
  const rootR = Math.max(0.2, pitchR - dedendum);

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    const aRootStart = a0 + step * 0.08;
    const aPitchLeft = a0 + step * 0.22;
    const aTipLeft = a0 + step * 0.34;
    const aTipRight = a0 + step * 0.56;
    const aPitchRight = a0 + step * 0.68;
    const aRootEnd = a0 + step * 0.82;

    const p0x = Math.cos(aRootStart) * rootR;
    const p0y = Math.sin(aRootStart) * rootR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(aPitchLeft) * pitchR, Math.sin(aPitchLeft) * pitchR);
    shape.lineTo(Math.cos(aTipLeft) * outerR, Math.sin(aTipLeft) * outerR);
    shape.lineTo(Math.cos(aTipRight) * outerR, Math.sin(aTipRight) * outerR);
    shape.lineTo(Math.cos(aPitchRight) * pitchR, Math.sin(aPitchRight) * pitchR);
    shape.lineTo(Math.cos(aRootEnd) * rootR, Math.sin(aRootEnd) * rootR);
  }
  shape.closePath();

  // Central arbor bore
  const bore = new THREE.Path();
  bore.absarc(0, 0, Math.min(0.18, rootR * 0.24), 0, Math.PI * 2, true);
  shape.holes.push(bore);

  // Watchmaker spoked cutouts on medium and large wheels
  if (spoked && rootR > 0.72) {
    const numSpokes = teeth >= 28 ? 6 : 5;
    const innerCutR = Math.max(0.28, rootR * 0.34);
    const outerCutR = rootR * 0.78;
    const spokeStep = (Math.PI * 2) / numSpokes;
    const halfGap = spokeStep * 0.33;

    for (let s = 0; s < numSpokes; s += 1) {
      const mid = s * spokeStep + spokeStep * 0.5;
      const hole = new THREE.Path();
      const segs = 10;
      for (let k = 0; k <= segs; k += 1) {
        const ang = mid - halfGap + (k / segs) * (halfGap * 2);
        const x = Math.cos(ang) * outerCutR;
        const y = Math.sin(ang) * outerCutR;
        if (k === 0) hole.moveTo(x, y);
        else hole.lineTo(x, y);
      }
      for (let k = segs; k >= 0; k -= 1) {
        const ang = mid - halfGap + (k / segs) * (halfGap * 2);
        hole.lineTo(Math.cos(ang) * innerCutR, Math.sin(ang) * innerCutR);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 8,
  });

  // Orient gear flat in XZ plane (rotating around Y axis) and center vertically
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness / 2, 0);
  geo.computeVertexNormals();
  gearGeoCache.set(key, geo);
  return geo;
}

/**
 * Generates a horological sawtooth escape wheel geometry (angled ratchet-style teeth).
 */
export function getEscapeWheelGeometry(teeth: number, thickness = 0.12): THREE.ExtrudeGeometry {
  const key = `escape-${teeth}-${thickness.toFixed(2)}`;
  const cached = gearGeoCache.get(key);
  if (cached) return cached;

  const pitchR = getPitchRadius(teeth);
  const outerR = pitchR + GEAR_MODULE * 1.15;
  const rootR = Math.max(0.24, pitchR - GEAR_MODULE * 1.1);

  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i += 1) {
    const a0 = i * step;
    const aBase = a0 + step * 0.1;
    const aHook = a0 + step * 0.58;
    const aTip = a0 + step * 0.68;
    const aBack = a0 + step * 0.36;

    const bx = Math.cos(aBase) * rootR;
    const by = Math.sin(aBase) * rootR;
    if (i === 0) shape.moveTo(bx, by);
    else shape.lineTo(bx, by);

    shape.lineTo(Math.cos(aHook) * outerR, Math.sin(aHook) * outerR);
    shape.lineTo(Math.cos(aTip) * (outerR * 0.96), Math.sin(aTip) * (outerR * 0.96));
    shape.lineTo(Math.cos(aBack) * (rootR * 1.05), Math.sin(aBack) * (rootR * 1.05));
  }
  shape.closePath();

  const bore = new THREE.Path();
  bore.absarc(0, 0, 0.15, 0, Math.PI * 2, true);
  shape.holes.push(bore);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -thickness / 2, 0);
  geo.computeVertexNormals();
  gearGeoCache.set(key, geo);
  return geo;
}

/**
 * Generates an Archimedes spiral spring coil for the open-worked Mainspring Barrel.
 */
export function getSpiralSpringGeometry(maxRadius: number): THREE.TubeGeometry {
  const key = `spiral-${maxRadius.toFixed(2)}`;
  const cached = gearGeoCache.get(key) as unknown as THREE.TubeGeometry | undefined;
  if (cached) return cached;

  const pts: THREE.Vector3[] = [];
  const turns = 4.2;
  const samples = 96;
  const minR = 0.18;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const ang = t * Math.PI * 2 * turns;
    const r = minR + t * (maxRadius - minR);
    pts.push(new THREE.Vector3(Math.cos(ang) * r, 0, Math.sin(ang) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 96, 0.024, 6, false);
  gearGeoCache.set(key, geo as unknown as THREE.ExtrudeGeometry);
  return geo;
}
