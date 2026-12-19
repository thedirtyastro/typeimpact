import * as THREE from 'three';
import { softSprite } from './keyboardTextures';

/**
 * Lightweight instanced particle pools that live in keyboard-local space.
 * Each themed keyboard picks which pools it uses and how it fills them.
 */

interface Particle {
  alive: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  grow: number;
  gravity: number;
  drag: number;
  spin: number;
  rot: number;
  axisX: number;
  axisY: number;
  axisZ: number;
  flutter: number;
  phase: number;
  bounce: number;
  floorY: number;
  fade: 'shrink' | 'bell' | 'late';
  stretch: number;
  color: THREE.Color;
}

export type PoolKind = 'billboard' | 'oriented' | 'tumble';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _qSpin = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

export interface SpawnOptions {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life?: number;
  size?: number;
  grow?: number;
  gravity?: number;
  drag?: number;
  spin?: number;
  flutter?: number;
  bounce?: number;
  floorY?: number;
  fade?: 'shrink' | 'bell' | 'late';
  stretch?: number;
  color?: number | THREE.Color;
}

export class FxPool {
  public readonly mesh: THREE.InstancedMesh;
  private particles: Particle[] = [];
  private cursor = 0;
  private kind: PoolKind;
  private anyAlive = false;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, count: number, kind: PoolKind) {
    this.kind = kind;
    this.mesh = new THREE.InstancedMesh(geometry, material, count);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.renderOrder = 4;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, size: 1,
        grow: 0, gravity: 0, drag: 0, spin: 0, rot: 0, axisX: 0, axisY: 1, axisZ: 0,
        flutter: 0, phase: 0, bounce: 0, floorY: -99, fade: 'shrink', stretch: 1,
        color: new THREE.Color(1, 1, 1),
      });
      this.mesh.setMatrixAt(i, _zero);
      this.mesh.setColorAt(i, new THREE.Color(1, 1, 1));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  spawn(o: SpawnOptions) {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % this.particles.length;
    p.alive = true;
    p.x = o.x;
    p.y = o.y;
    p.z = o.z;
    p.vx = o.vx ?? 0;
    p.vy = o.vy ?? 0;
    p.vz = o.vz ?? 0;
    p.age = 0;
    p.life = o.life ?? 0.6;
    p.size = o.size ?? 0.05;
    p.grow = o.grow ?? 0;
    p.gravity = o.gravity ?? 0;
    p.drag = o.drag ?? 0;
    p.spin = o.spin ?? 0;
    p.rot = Math.random() * Math.PI * 2;
    _axis.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    p.axisX = _axis.x;
    p.axisY = _axis.y;
    p.axisZ = _axis.z;
    p.flutter = o.flutter ?? 0;
    p.phase = Math.random() * Math.PI * 2;
    p.bounce = o.bounce ?? 0;
    p.floorY = o.floorY ?? -99;
    p.fade = o.fade ?? 'shrink';
    p.stretch = o.stretch ?? 1;
    if (o.color instanceof THREE.Color) p.color.copy(o.color);
    else p.color.setHex(o.color ?? 0xffffff);
    this.anyAlive = true;
  }

  clear() {
    for (let i = 0; i < this.particles.length; i++) {
      this.particles[i].alive = false;
      this.mesh.setMatrixAt(i, _zero);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.anyAlive = false;
  }

  update(dt: number, camQuatLocal: THREE.Quaternion) {
    if (!this.anyAlive) return;
    let alive = false;
    let colorsDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.alive) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.alive = false;
        this.mesh.setMatrixAt(i, _zero);
        continue;
      }
      alive = true;
      const dragK = Math.exp(-p.drag * dt);
      p.vx *= dragK;
      p.vz *= dragK;
      p.vy = p.vy * dragK + p.gravity * dt;
      const flutterX = p.flutter ? Math.sin(p.age * 6 + p.phase) * p.flutter : 0;
      p.x += (p.vx + flutterX) * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < p.floorY) {
        p.y = p.floorY;
        if (p.bounce > 0 && Math.abs(p.vy) > 0.3) {
          p.vy = -p.vy * p.bounce;
          p.vx *= 0.6;
          p.vz *= 0.6;
        } else {
          p.vy = 0;
          p.vx *= 0.8;
          p.vz *= 0.8;
        }
      }
      p.rot += p.spin * dt;

      const t = p.age / p.life;
      let k: number;
      if (p.fade === 'bell') k = Math.sin(Math.PI * Math.min(1, t * 1.15));
      else if (p.fade === 'late') k = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      else k = 1 - t;
      const sz = Math.max(0, (p.size + p.grow * p.age) * k);
      _p.set(p.x, p.y, p.z);

      if (this.kind === 'billboard') {
        _q.copy(camQuatLocal);
        _qSpin.setFromAxisAngle(_v.set(0, 0, 1), p.rot);
        _q.multiply(_qSpin);
        _s.set(sz, sz, sz);
      } else if (this.kind === 'oriented') {
        _v.set(p.vx, p.vy, p.vz);
        const speed = _v.length();
        if (speed > 1e-4) _q.setFromUnitVectors(_up, _v.multiplyScalar(1 / speed));
        const st = Math.min(4, 1 + speed * 0.5) * p.stretch;
        _s.set(sz, sz * st, sz);
      } else {
        _axis.set(p.axisX, p.axisY, p.axisZ);
        _q.setFromAxisAngle(_axis, p.rot + (p.flutter ? Math.sin(p.age * 5 + p.phase) * 0.8 : 0));
        _s.set(sz, sz, sz);
      }
      _m.compose(_p, _q, _s);
      this.mesh.setMatrixAt(i, _m);
      this.mesh.setColorAt(i, p.color);
      colorsDirty = true;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (colorsDirty && this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.anyAlive = alive;
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/* ---------- ready-made geometries/materials ---------- */

export function additiveMaterial(map?: THREE.Texture) {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: map ?? null,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}

export function spritePool(count: number, additive = true) {
  const geo = new THREE.PlaneGeometry(1, 1);
  const mat = additive
    ? additiveMaterial(softSprite())
    : new THREE.MeshBasicMaterial({
        map: softSprite(),
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      });
  return new FxPool(geo, mat, count, 'billboard');
}

export function sparkPool(count: number) {
  const geo = new THREE.BoxGeometry(0.18, 1, 0.18);
  geo.translate(0, -0.5, 0);
  return new FxPool(geo, additiveMaterial(), count, 'oriented');
}

export function glowDotPool(count: number) {
  const geo = new THREE.IcosahedronGeometry(0.5, 0);
  return new FxPool(geo, additiveMaterial(), count, 'tumble');
}

export function leafPool(count: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.quadraticCurveTo(0.42, -0.1, 0, 0.5);
  s.quadraticCurveTo(-0.42, -0.1, 0, -0.5);
  const geo = new THREE.ShapeGeometry(s, 6);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.6,
    side: THREE.DoubleSide,
    emissive: 0x123a08,
    emissiveIntensity: 0.4,
  });
  return new FxPool(geo, mat, count, 'tumble');
}

export function chunkPool(count: number, material?: THREE.Material) {
  const geo = new THREE.DodecahedronGeometry(0.5, 0);
  const mat =
    material ??
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true });
  return new FxPool(geo, mat, count, 'tumble');
}

/** Expanding flat ring pulses at the base of a key (non-instanced, few). */
export class RingPulses {
  public readonly group = new THREE.Group();
  private rings: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; age: number; life: number; max: number }> = [];
  private cursor = 0;

  constructor(count = 6) {
    const geo = new THREE.RingGeometry(0.82, 1, 40);
    geo.rotateX(-Math.PI / 2);
    for (let i = 0; i < count; i++) {
      const mat = additiveMaterial();
      mat.opacity = 0;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.rings.push({ mesh, mat, age: 0, life: 0.5, max: 0.6 });
    }
  }

  spawn(x: number, y: number, z: number, color: number, max = 0.6, life = 0.45) {
    const r = this.rings[this.cursor];
    this.cursor = (this.cursor + 1) % this.rings.length;
    r.mesh.position.set(x, y, z);
    r.mat.color.setHex(color);
    r.age = 0;
    r.life = life;
    r.max = max;
    r.mesh.visible = true;
  }

  update(dt: number) {
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.age += dt;
      const t = r.age / r.life;
      if (t >= 1) {
        r.mesh.visible = false;
        continue;
      }
      const s = 0.1 + (1 - Math.pow(1 - t, 3)) * r.max;
      r.mesh.scale.setScalar(s);
      r.mat.opacity = (1 - t) * 0.9;
    }
  }

  clear() {
    for (const r of this.rings) r.mesh.visible = false;
  }

  dispose() {
    this.rings[0]?.mesh.geometry.dispose();
    for (const r of this.rings) r.mat.dispose();
  }
}
