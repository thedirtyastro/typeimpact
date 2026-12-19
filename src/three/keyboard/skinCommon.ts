import * as THREE from 'three';
import type { WorldTheme } from '../worldThemes';
import type { KeySpec } from './keyboardLayout';
import {
  FxPool,
  RingPulses,
  chunkPool,
  glowDotPool,
  leafPool,
  sparkPool,
  spritePool,
} from './keyFx';

export type DamageKind = 'none' | 'missing_cap' | 'cracked';

export interface SkinPalette {
  /** Correct-key illumination colour */
  accent: number;
  /** Peak flash / lit legend colour */
  accentHot: number;
  ledIdle: number;
  ledIdleIntensity: number;
  underglow: number;
  underglowIntensity: number;
  /** Point light colour that follows key presses */
  lightColor: number;
  lightIntensity: number;
  fillIntensity: number;
}

export interface CapBuild {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  capY: number;
  legendY: number;
  legendW: number;
  legendD: number;
  legendColor: number;
  legendLit: number;
  restRotX: number;
  restRotZ: number;
  /** 0..1: how far cap albedo shifts toward the accent while lit */
  litMix: number;
  litEmissive: number;
  baseEmissive: number;
  baseEmissiveIntensity: number;
  /** cracked overlay seed (>0 draws cracks over the legend) */
  crackSeed?: number;
}

export interface SwitchMaterials {
  housing: THREE.MeshStandardMaterial;
  stem: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  pad: THREE.MeshStandardMaterial;
}

export interface SkinRuntime {
  update(dt: number, t: number, glow: number): void;
  /** Local (skin-group) position of the pressed key's top surface. */
  onPress(x: number, y: number, z: number, correct: boolean, wordClear?: boolean): void;
}

export interface KeyboardSkinDef {
  id: WorldTheme;
  palette: SkinPalette;
  legendFont: string;
  missing: Set<string>;
  cracked: Set<string>;
  plateMaterial(): THREE.Material;
  plateGlowMaterial(): THREE.Material;
  switchMaterials(): SwitchMaterials;
  buildCap(spec: KeySpec, damage: DamageKind, index: number): CapBuild;
  decorateBrokenSwitch(group: THREE.Group, spec: KeySpec, mats: SwitchMaterials): void;
  buildFrame(group: THREE.Group, fx: FxKit): SkinRuntime;
}

/* ------------------------------------------------------------------ */
/* FX kit: lazily created pools owned by one skin group                */
/* ------------------------------------------------------------------ */
export class FxKit {
  public readonly group = new THREE.Group();
  public enabled = true;
  private pools: FxPool[] = [];
  private ringPulses: RingPulses | null = null;

  private add(pool: FxPool) {
    this.pools.push(pool);
    this.group.add(pool.mesh);
    return pool;
  }
  sparks(n: number) {
    return this.add(sparkPool(n));
  }
  dots(n: number) {
    return this.add(glowDotPool(n));
  }
  leaves(n: number) {
    return this.add(leafPool(n));
  }
  sprites(n: number, additive = true) {
    return this.add(spritePool(n, additive));
  }
  chunks(n: number, mat?: THREE.Material) {
    return this.add(chunkPool(n, mat));
  }
  get rings() {
    if (!this.ringPulses) {
      this.ringPulses = new RingPulses(8);
      this.group.add(this.ringPulses.group);
    }
    return this.ringPulses;
  }
  update(dt: number, camQuatLocal: THREE.Quaternion) {
    for (const p of this.pools) p.update(dt, camQuatLocal);
    this.ringPulses?.update(dt);
  }
  clear() {
    for (const p of this.pools) p.clear();
    this.ringPulses?.clear();
  }
  dispose() {
    for (const p of this.pools) p.dispose();
    this.ringPulses?.dispose();
  }
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */
export function seeded(seed: number) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function rand(a: number, b: number) {
  return a + Math.random() * (b - a);
}

export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

export function chamferRectShape(w: number, h: number, c: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + c, -hh);
  s.lineTo(hw - c, -hh);
  s.lineTo(hw, -hh + c);
  s.lineTo(hw, hh - c);
  s.lineTo(hw - c, hh);
  s.lineTo(-hw + c, hh);
  s.lineTo(-hw, hh - c);
  s.lineTo(-hw, -hh + c);
  s.closePath();
  return s;
}

export function jaggedRectShape(w: number, h: number, amp: number, seed: number): THREE.Shape {
  const r = seeded(seed);
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const pts: Array<[number, number]> = [];
  const edge = (x0: number, y0: number, x1: number, y1: number, nx: number, ny: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const o = (r() - 0.35) * amp;
      pts.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]);
    }
  };
  edge(-hw, -hh, hw, -hh, 0, -1, 26);
  edge(hw, -hh, hw, hh, 1, 0, 9);
  edge(hw, hh, -hw, hh, 0, 1, 26);
  edge(-hw, hh, -hw, -hh, -1, 0, 9);
  s.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  s.closePath();
  return s;
}

/**
 * Raised frame with a rectangular key well cut out of it.
 * Result spans y ∈ [topY - height, topY] (bevel included in the top).
 */
export function rimFrameGeometry(
  outer: THREE.Shape,
  holeW: number,
  holeD: number,
  height: number,
  topY: number,
  bevel: number,
  bevelSegments: number,
  holeRadius = 0.06,
): THREE.BufferGeometry {
  const hole = roundedRectShape(holeW, holeD, holeRadius);
  outer.holes = [new THREE.Path(hole.getPoints(8))];
  const depth = Math.max(0.01, height - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, topY - bevel, 0);
  geo.computeVertexNormals();
  return geo;
}

export function solidSlabGeometry(
  outer: THREE.Shape,
  height: number,
  topY: number,
  bevel: number,
  bevelSegments = 2,
): THREE.BufferGeometry {
  const depth = Math.max(0.01, height - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, topY - bevel, 0);
  return geo;
}

export interface CapShapeOptions {
  height: number;
  radius: number;
  taperX: number;
  taperZ: number;
  /** negative = concave scoop, positive = convex */
  dish: number;
  bevel: number;
  bevelSegments: number;
  insetW?: number;
  insetD?: number;
  /** deterministic per-vertex roughness (rock/hand-cut caps) */
  noiseAmp?: number;
  noiseSeed?: number;
  /** spherical dish rather than cylindrical */
  spherical?: boolean;
}

/** Tapered, scooped keycap. Bottom at y = -bevel, top at height + bevel. */
export function keycapGeometry(
  keyW: number,
  keyD: number,
  isSpacebar: boolean,
  o: CapShapeOptions,
): THREE.BufferGeometry {
  const baseW = keyW * (o.insetW ?? 0.94);
  const baseD = keyD * (o.insetD ?? 0.92);
  const shape = roundedRectShape(baseW, baseD, o.radius);
  let geo: THREE.BufferGeometry = new THREE.ExtrudeGeometry(shape, {
    depth: o.height,
    bevelEnabled: o.bevel > 0,
    bevelThickness: o.bevel,
    bevelSize: o.bevel,
    bevelSegments: o.bevelSegments,
    curveSegments: 5,
  });
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const minY = -o.bevel;
  const maxY = o.height + o.bevel;
  const spanY = Math.max(0.001, maxY - minY);
  const r = o.noiseAmp ? seeded(o.noiseSeed ?? 1) : null;
  const jitterCache = new Map<string, [number, number, number]>();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.max(0, Math.min(1, (y - minY) / spanY));
    const taperX = THREE.MathUtils.lerp(1.0, isSpacebar ? Math.max(o.taperX, 0.93) : o.taperX, t);
    const taperZ = THREE.MathUtils.lerp(1.0, o.taperZ, t);
    let nx = x * taperX;
    let nz = z * taperZ;
    let ny = y;
    if (t > 0.72 && o.dish !== 0) {
      const f = (t - 0.72) / 0.28;
      const rx = Math.min(1, Math.abs(nx) / (baseW * 0.45));
      const rz = Math.min(1, Math.abs(nz) / (baseD * 0.45));
      const radial = o.spherical ? Math.min(1, Math.sqrt(rx * rx + rz * rz)) : rx;
      const sign = isSpacebar ? 1 : Math.sign(o.dish);
      ny += sign * (1 - radial * radial) * Math.abs(o.dish) * f;
    }
    if (r && o.noiseAmp) {
      // share jitter across coincident vertices so the mesh stays closed
      const key = `${nx.toFixed(3)}|${ny.toFixed(3)}|${nz.toFixed(3)}`;
      let j = jitterCache.get(key);
      if (!j) {
        j = [(r() - 0.5) * o.noiseAmp, (r() - 0.5) * o.noiseAmp * 0.8, (r() - 0.5) * o.noiseAmp];
        jitterCache.set(key, j);
      }
      nx += j[0] * (0.4 + t);
      ny += j[1] * t;
      nz += j[2] * (0.4 + t);
    }
    pos.setXYZ(i, nx, ny, nz);
  }
  if (o.noiseAmp && geo.index) {
    geo = geo.toNonIndexed();
  }
  geo.computeVertexNormals();
  return geo;
}

/** Jitter every vertex of a geometry by noise (shared on coincident verts). */
export function roughenGeometry(geo: THREE.BufferGeometry, amp: number, seed: number, yScale = 1) {
  const r = seeded(seed);
  const pos = geo.attributes.position;
  const cacheJ = new Map<string, [number, number, number]>();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x.toFixed(3)}|${y.toFixed(3)}|${z.toFixed(3)}`;
    let j = cacheJ.get(key);
    if (!j) {
      j = [(r() - 0.5) * amp, (r() - 0.5) * amp * yScale, (r() - 0.5) * amp];
      cacheJ.set(key, j);
    }
    pos.setXYZ(i, x + j[0], y + j[1], z + j[2]);
  }
  geo.computeVertexNormals();
  return geo;
}

export function gearGeometry(teeth: number, outer: number, inner: number, hole: number, depth: number) {
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.5;
    const a3 = a0 + step * 0.72;
    if (i === 0) shape.moveTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    else shape.lineTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    shape.lineTo(Math.cos(a1) * outer, Math.sin(a1) * outer);
    shape.lineTo(Math.cos(a2) * outer, Math.sin(a2) * outer);
    shape.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner);
  }
  shape.closePath();
  const h = new THREE.Path();
  h.absarc(0, 0, hole, 0, Math.PI * 2, true);
  shape.holes.push(h);
  // spokes cut-outs
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const cx = Math.cos(a) * (inner * 0.58);
    const cy = Math.sin(a) * (inner * 0.58);
    const p = new THREE.Path();
    p.absarc(cx, cy, inner * 0.18, 0, Math.PI * 2, true);
    shape.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.15,
    bevelSize: depth * 0.12,
    bevelSegments: 1,
  });
  g.center();
  return g;
}

export function std(params: THREE.MeshStandardMaterialParameters) {
  return new THREE.MeshStandardMaterial(params);
}

export function phys(params: THREE.MeshPhysicalMaterialParameters) {
  return new THREE.MeshPhysicalMaterial(params);
}

export function emissive(color: number, intensity = 1.5) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.3,
    toneMapped: false,
  });
}

export function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  parent: THREE.Object3D,
  pos?: [number, number, number],
  rot?: [number, number, number],
  scale?: [number, number, number],
  shadows = true,
) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  m.castShadow = shadows;
  m.receiveShadow = shadows;
  parent.add(m);
  return m;
}

/** Clone a texture with a random offset (shares the image source). */
export function offsetClone(t: THREE.Texture | undefined, repeat = 1): THREE.Texture | null {
  if (!t) return null;
  const c = t.clone();
  c.offset.set(Math.random(), Math.random());
  c.repeat.set(repeat, repeat);
  c.needsUpdate = true;
  return c;
}
