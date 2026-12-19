import * as THREE from 'three';
import { FractureShard } from './meshFracture';
import { getCastCharcoalMaps } from './proceduralTextures';
import { WorldTheme } from './worldThemes';

interface ActiveShard {
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  age: number;
  maxAge: number;
}

interface EmberParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  scale: number;
  age: number;
  maxAge: number;
}

interface ConfettiParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  maxAge: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
}

interface StrikeBeam {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
}

interface SmokePuff {
  group: THREE.Group;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  baseScale: number;
}

interface FlyingKeycap {
  group: THREE.Group;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  vrz: number;
  age: number;
  maxAge: number;
}

const MAX_EMBERS = 220;
const MAX_CONFETTI = 160;
const MAX_RINGS = 12;
const MAX_BEAMS = 10;
const MAX_PUFFS = 10;
const MAX_FLYING_CAPS = 6;

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _up = new THREE.Vector3(0, 1, 0);
const _beamDir = new THREE.Vector3();
const _beamMid = new THREE.Vector3();

function createKeycapMiniTexture(letter: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#ff4b18';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#1c1c21';
  ctx.fillRect(6, 6, 116, 116);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 68px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 66);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function pickThemeEmberColor(theme: WorldTheme): number {
  const r = Math.random();
  if (theme === 'volcano') {
    return r < 0.2 ? 0xffb830 : r < 0.78 ? 0xff3b00 : 0x261d1c;
  }
  if (theme === 'forest') {
    return r < 0.35 ? 0xd9ff66 : r < 0.78 ? 0xffa828 : 0x458f3d;
  }
  if (theme === 'moon') {
    return r < 0.3 ? 0xffffff : r < 0.75 ? 0x99ccff : 0x6b7c9c;
  }
  if (theme === 'factory') {
    return r < 0.3 ? 0xffe48a : r < 0.78 ? 0xff5e14 : 0x383a44;
  }
  return r < 0.25 ? 0xffffff : r < 0.74 ? 0xff4d18 : 0x202024;
}

export class ParticleSystem {
  public readonly root = new THREE.Group();

  private maxAnisotropy: number;
  private currentTheme: WorldTheme = 'clean';
  private qualityScale = 1;

  private activeShards: ActiveShard[] = [];
  private embers: EmberParticle[] = [];
  private emberMesh: THREE.InstancedMesh;
  private confetti: ConfettiParticle[] = [];
  private confettiMesh: THREE.InstancedMesh;
  private rings: ShockwaveRing[] = [];
  private beams: StrikeBeam[] = [];
  private puffs: SmokePuff[] = [];
  private flyingCaps: FlyingKeycap[] = [];
  private targetReticle: THREE.Mesh;
  private targetReticleMat: THREE.MeshBasicMaterial;
  private reticlePulse = 0;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = maxAnisotropy;

    // 1. Ember / Spark InstancedMesh
    const emberGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const emberMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.15,
      emissive: 0xff4500,
      emissiveIntensity: 0.65,
    });
    this.emberMesh = new THREE.InstancedMesh(emberGeo, emberMat, MAX_EMBERS);
    this.emberMesh.frustumCulled = false;
    this.emberMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    for (let i = 0; i < MAX_EMBERS; i++) {
      this.embers.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        scale: 0,
        age: 0,
        maxAge: 1,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.emberMesh.setMatrixAt(i, _dummy.matrix);
      _color.setHex(0xff5218);
      this.emberMesh.setColorAt(i, _color);
    }
    this.emberMesh.instanceMatrix.needsUpdate = true;
    if (this.emberMesh.instanceColor) {
      this.emberMesh.instanceColor.needsUpdate = true;
    }
    this.root.add(this.emberMesh);

    // 2. Confetti Strips InstancedMesh
    const confettiGeo = new THREE.PlaneGeometry(0.18, 0.34);
    const confettiMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    this.confettiMesh = new THREE.InstancedMesh(
      confettiGeo,
      confettiMat,
      MAX_CONFETTI,
    );
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const confettiColors = [0xff4f1a, 0xffffff, 0xffb800, 0xff7597];
    for (let i = 0; i < MAX_CONFETTI; i++) {
      this.confetti.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        age: 0,
        maxAge: 1,
      });
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, _dummy.matrix);
      _color.setHex(confettiColors[i % confettiColors.length]);
      this.confettiMesh.setColorAt(i, _color);
    }
    this.confettiMesh.instanceMatrix.needsUpdate = true;
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }
    this.root.add(this.confettiMesh);

    // 3. Shockwave Rings pool
    const ringGeo = new THREE.RingGeometry(0.78, 0.94, 48);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff4d18,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.rings.push({
        mesh,
        material: mat,
        age: 1,
        maxAge: 1,
        startScale: 1,
        endScale: 3,
      });
    }

    // 4. Energy Strike Beams pool
    const beamGeo = new THREE.CylinderGeometry(0.055, 0.025, 1, 8);
    for (let i = 0; i < MAX_BEAMS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xff6224,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(beamGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.beams.push({
        mesh,
        material: mat,
        age: 1,
        maxAge: 1,
      });
    }

    // 5. Target Key Reticle on Keyboard
    const retGeo = new THREE.RingGeometry(0.28, 0.36, 36);
    retGeo.rotateX(-Math.PI / 2);
    this.targetReticleMat = new THREE.MeshBasicMaterial({
      color: 0xff4d18,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.targetReticle = new THREE.Mesh(retGeo, this.targetReticleMat);
    this.targetReticle.visible = false;
    this.root.add(this.targetReticle);

    // 6. Smoke / Steam Puffs pool
    const puffGeo = new THREE.SphereGeometry(0.32, 12, 10);
    const puffMat = new THREE.MeshStandardMaterial({
      color: 0xf4efe8,
      roughness: 0.95,
      metalness: 0.0,
    });
    for (let i = 0; i < MAX_PUFFS; i++) {
      const group = new THREE.Group();
      const offsets = [
        [0, 0, 0, 1.0],
        [-0.28, -0.06, 0.1, 0.78],
        [0.28, -0.04, -0.08, 0.82],
        [0.05, 0.22, 0.08, 0.7],
      ];
      for (const [ox, oy, oz, s] of offsets) {
        const m = new THREE.Mesh(puffGeo, puffMat);
        m.position.set(ox, oy, oz);
        m.scale.setScalar(s);
        group.add(m);
      }
      group.visible = false;
      this.root.add(group);
      this.puffs.push({
        group,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 1,
        maxAge: 1,
        baseScale: 1,
      });
    }

    // 7. Tumbling 3D Keycap Props pool
    const letters = ['K', 'M', 'A', 'N', 'T', 'D'];
    const capBodyGeo = new THREE.BoxGeometry(0.62, 0.3, 0.62);
    const capFaceGeo = new THREE.PlaneGeometry(0.52, 0.52);
    capFaceGeo.rotateX(-Math.PI / 2);
    const capBodyMat = new THREE.MeshStandardMaterial({
      color: 0xff4b18,
      roughness: 0.32,
      metalness: 0.18,
    });
    for (let i = 0; i < MAX_FLYING_CAPS; i++) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(capBodyGeo, capBodyMat);
      g.add(body);
      const tex = createKeycapMiniTexture(letters[i % letters.length]);
      tex.anisotropy = maxAnisotropy;
      const faceMat = new THREE.MeshBasicMaterial({ map: tex });
      const face = new THREE.Mesh(capFaceGeo, faceMat);
      face.position.y = 0.155;
      g.add(face);
      g.visible = false;
      this.root.add(g);
      this.flyingCaps.push({
        group: g,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        vrx: 0,
        vry: 0,
        vrz: 0,
        age: 0,
        maxAge: 1,
      });
    }
  }

  public setTheme(theme: WorldTheme) {
    this.currentTheme = theme;
  }

  public setQualityScale(scale: number) {
    this.qualityScale = Math.max(0.4, Math.min(1, scale));
  }

  public setTargetReticlePosition(worldPos: THREE.Vector3 | null) {
    if (!worldPos) {
      this.targetReticle.visible = false;
      return;
    }
    this.targetReticle.visible = true;
    this.targetReticle.position.set(worldPos.x, worldPos.y + 0.06, worldPos.z);
    this.targetReticle.rotation.x = 0.14;
  }

  public spawnStrikeBeam(
    from: THREE.Vector3,
    to: THREE.Vector3,
    colorHex = 0xff5e1a,
  ) {
    for (const b of this.beams) {
      if (b.age < b.maxAge) continue;
      _beamDir.subVectors(to, from);
      const len = _beamDir.length();
      if (len < 0.01) return;

      _beamMid.addVectors(from, to).multiplyScalar(0.5);
      _beamDir.normalize();

      b.age = 0;
      b.maxAge = 0.22;
      b.mesh.position.copy(_beamMid);
      b.mesh.quaternion.setFromUnitVectors(_up, _beamDir);
      b.mesh.scale.set(1.25, len, 1.25);
      b.material.color.setHex(colorHex);
      b.material.opacity = 0.95;
      b.mesh.visible = true;
      return;
    }
  }

  public spawnDangerBurst(cx: number, cz: number) {
    this.spawnEmberBurst(cx, 1.2, cz, Math.round(26 * this.qualityScale), 1.25, 0xff1620);
    this.spawnRing(cx, 0.04, cz, 0.5, 4.6, 0.42, 0xff1822);
  }

  public spawnLetterFracture(
    shards: FractureShard[],
    letterWorldOrigin: THREE.Vector3,
    combo: number,
    theme: WorldTheme = this.currentTheme,
  ) {
    const power = 1 + Math.min(combo, 40) * 0.018;
    const charcoalMaps = getCastCharcoalMaps(this.maxAnisotropy);
    const isMoon = theme === 'moon';
    const baseHex = isMoon ? 0xcfd6e4 : 0x222228;
    const emberHex =
      theme === 'forest'
        ? 0xff9824
        : isMoon
          ? 0x80baff
          : 0xff4500;

    for (const shard of shards) {
      const mat = new THREE.MeshStandardMaterial({
        color: baseHex,
        roughness: 0.36,
        metalness: 0.42,
        bumpMap: charcoalMaps.bumpMap,
        bumpScale: 0.022,
        roughnessMap: charcoalMaps.roughnessMap,
        emissive: emberHex,
        emissiveIntensity: 0.68,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(shard.geometry, mat);
      mesh.castShadow = true;
      mesh.position.set(
        letterWorldOrigin.x + shard.centroid.x,
        letterWorldOrigin.y + shard.centroid.y,
        letterWorldOrigin.z + shard.centroid.z,
      );
      this.root.add(mesh);

      const dirX = shard.centroid.x + (Math.random() - 0.5) * 0.85;
      const dirY = shard.centroid.y * 0.4 + 0.65 + Math.random() * 0.95;
      const dirZ = (Math.random() - 0.35) * 1.45;
      const lowGMul = isMoon ? 0.72 : 1.0;

      this.activeShards.push({
        mesh,
        material: mat,
        vx: dirX * (4.4 + Math.random() * 3.8) * power * lowGMul,
        vy: dirY * (4.8 + Math.random() * 3.4) * power * lowGMul,
        vz: dirZ * (3.4 + Math.random() * 2.6) * lowGMul,
        rx: (Math.random() - 0.5) * 12,
        ry: (Math.random() - 0.5) * 12,
        rz: (Math.random() - 0.5) * 12,
        age: 0,
        maxAge: (isMoon ? 1.05 : 0.78) + Math.random() * 0.25,
      });
    }

    this.spawnEmberBurst(
      letterWorldOrigin.x,
      letterWorldOrigin.y + 1.35,
      letterWorldOrigin.z,
      Math.round(24 * this.qualityScale),
      power,
      undefined,
      theme,
    );

    const ringHex =
      theme === 'moon' ? 0x8cc2ff : theme === 'forest' ? 0xa4eb4c : 0xff4d18;
    this.spawnRing(
      letterWorldOrigin.x,
      0.03,
      letterWorldOrigin.z,
      0.45,
      2.8,
      0.38,
      ringHex,
    );
  }

  public spawnEmberBurst(
    ox: number,
    oy: number,
    oz: number,
    count: number,
    power = 1,
    overrideHex?: number,
    theme: WorldTheme = this.currentTheme,
  ) {
    let spawned = 0;
    for (let i = 0; i < MAX_EMBERS && spawned < count; i++) {
      const e = this.embers[i];
      if (e.active) continue;
      e.active = true;
      e.x = ox + (Math.random() - 0.5) * 0.9;
      e.y = oy + (Math.random() - 0.5) * 0.9;
      e.z = oz + (Math.random() - 0.5) * 0.5;
      const angle = Math.random() * Math.PI * 2;
      const speed = (3.4 + Math.random() * 7.5) * power;
      e.vx = Math.cos(angle) * speed;
      e.vy = (2.8 + Math.random() * 6.8) * power;
      e.vz = Math.sin(angle) * speed * 0.65 + (Math.random() - 0.3) * 2;
      e.rx = Math.random() * Math.PI;
      e.ry = Math.random() * Math.PI;
      e.scale = 0.6 + Math.random() * 0.95;
      e.age = 0;
      e.maxAge = (theme === 'moon' ? 0.9 : 0.55) + Math.random() * 0.45;

      if (overrideHex !== undefined) {
        _color.setHex(overrideHex);
      } else {
        _color.setHex(pickThemeEmberColor(theme));
      }
      this.emberMesh.setColorAt(i, _color);
      spawned++;
    }
    if (this.emberMesh.instanceColor) {
      this.emberMesh.instanceColor.needsUpdate = true;
    }
  }

  public spawnWordClearEffects(
    centerX: number,
    centerZ: number,
    combo: number,
    celebrationMode = false,
    theme: WorldTheme = this.currentTheme,
  ) {
    const rawCount = celebrationMode ? 90 : combo >= 20 ? 52 : 28;
    const count = Math.max(10, Math.round(rawCount * this.qualityScale));

    const palette =
      theme === 'forest'
        ? [0xb5f25c, 0xffe46b, 0x4ca64a, 0xffffff]
        : theme === 'moon'
          ? [0x99ccff, 0xffffff, 0xc9b8ff, 0xff7a22]
          : theme === 'factory'
            ? [0xff6a18, 0xffcc44, 0xffffff, 0xd8dce4]
            : [0xff4f1a, 0xffffff, 0xffb800, 0xff7597];

    let spawned = 0;
    for (let i = 0; i < MAX_CONFETTI && spawned < count; i++) {
      const c = this.confetti[i];
      if (c.active) continue;
      c.active = true;
      c.x = centerX + (Math.random() - 0.5) * 4.4;
      c.y = 1.8 + Math.random() * 1.5;
      c.z = centerZ + (Math.random() - 0.5) * 1.5;
      c.vx = (Math.random() - 0.5) * 9.5;
      c.vy = 4.5 + Math.random() * 6.5;
      c.vz = (Math.random() - 0.2) * 5.5;
      c.rx = Math.random() * Math.PI;
      c.ry = Math.random() * Math.PI;
      c.rz = Math.random() * Math.PI;
      c.vrx = (Math.random() - 0.5) * 14;
      c.vry = (Math.random() - 0.5) * 14;
      c.vrz = (Math.random() - 0.5) * 14;
      c.age = 0;
      c.maxAge = (theme === 'moon' ? 2.1 : 1.4) + Math.random() * 0.9;
      _color.setHex(palette[i % palette.length]);
      this.confettiMesh.setColorAt(i, _color);
      spawned++;
    }
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }

    this.spawnSmokePuff(centerX - 1.45, 0.28, centerZ + 0.5, -3.4);
    this.spawnSmokePuff(centerX + 1.45, 0.28, centerZ + 0.5, 3.4);
    if (theme === 'factory') {
      this.spawnSmokePuff(centerX, 0.4, centerZ - 0.3, 0.4);
    }

    const ringHex =
      theme === 'moon' ? 0x8cc2ff : theme === 'forest' ? 0xb5f25c : 0xff4d18;
    this.spawnRing(centerX, 0.035, centerZ, 0.75, 5.6, 0.55, ringHex);

    if (combo >= 5 || celebrationMode) {
      const capCount = combo >= 24 ? 2 : 1;
      let capsSpawned = 0;
      for (const cap of this.flyingCaps) {
        if (cap.active || capsSpawned >= capCount) continue;
        cap.active = true;
        cap.group.visible = true;
        cap.group.position.set(
          centerX + (Math.random() - 0.5) * 2.2,
          1.0,
          centerZ + 1.2,
        );
        cap.vx = (Math.random() - 0.5) * 4.5;
        cap.vy = 4.2 + Math.random() * 2.6;
        cap.vz = 5.2 + Math.random() * 2.4;
        cap.vrx = (Math.random() - 0.5) * 11;
        cap.vry = (Math.random() - 0.5) * 11;
        cap.vrz = (Math.random() - 0.5) * 11;
        cap.age = 0;
        cap.maxAge = 1.05;
        capsSpawned++;
      }
    }
  }

  private spawnSmokePuff(x: number, y: number, z: number, vx: number) {
    for (const p of this.puffs) {
      if (p.age < p.maxAge) continue;
      p.age = 0;
      p.maxAge = 0.52;
      p.vx = vx;
      p.vy = 0.55;
      p.vz = 0.6;
      p.baseScale = 0.7 + Math.random() * 0.35;
      p.group.position.set(x, y, z);
      p.group.scale.setScalar(0.2);
      p.group.visible = true;
      return;
    }
  }

  public spawnRing(
    x: number,
    y: number,
    z: number,
    startScale: number,
    endScale: number,
    maxAge: number,
    colorHex = 0xff4d18,
  ) {
    for (const r of this.rings) {
      if (r.age < r.maxAge) continue;
      r.age = 0;
      r.maxAge = maxAge;
      r.startScale = startScale;
      r.endScale = endScale;
      r.mesh.position.set(x, y, z);
      r.mesh.scale.setScalar(startScale);
      r.material.color.setHex(colorHex);
      r.material.opacity = 0.9;
      r.mesh.visible = true;
      return;
    }
  }

  public update(dt: number) {
    const gravityMul = this.currentTheme === 'moon' ? 0.38 : 1.0;

    // 1. Update fractured letter shards
    for (let i = this.activeShards.length - 1; i >= 0; i--) {
      const s = this.activeShards[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.root.remove(s.mesh);
        s.material.dispose();
        this.activeShards.splice(i, 1);
        continue;
      }

      s.vy -= 26 * gravityMul * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;

      if (s.mesh.position.y < 0.14) {
        s.mesh.position.y = 0.14;
        s.vy = Math.abs(s.vy) * 0.32;
        s.vx *= 0.82;
        s.vz *= 0.82;
      }

      s.mesh.rotation.x += s.rx * dt;
      s.mesh.rotation.y += s.ry * dt;
      s.mesh.rotation.z += s.rz * dt;

      const t = s.age / s.maxAge;
      s.material.emissiveIntensity = Math.max(0, 0.68 * (1 - t * 3.2));

      if (t > 0.6) {
        const shrink = Math.max(0.01, 1 - (t - 0.6) / 0.4);
        s.mesh.scale.setScalar(shrink);
      }
    }

    // 2. Update Embers
    let embersDirty = false;
    for (let i = 0; i < MAX_EMBERS; i++) {
      const e = this.embers[i];
      if (!e.active) continue;
      embersDirty = true;
      e.age += dt;
      if (e.age >= e.maxAge) {
        e.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.emberMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      e.vy -= 22 * gravityMul * dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.z += e.vz * dt;
      if (e.y < 0.08) {
        e.y = 0.08;
        e.vy = Math.abs(e.vy) * 0.38;
        e.vx *= 0.78;
        e.vz *= 0.78;
      }
      e.rx += 7 * dt;
      e.ry += 6 * dt;

      const t = e.age / e.maxAge;
      const sc = e.scale * (1 - t * 0.75);
      _dummy.position.set(e.x, e.y, e.z);
      _dummy.rotation.set(e.rx, e.ry, 0);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      this.emberMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (embersDirty) {
      this.emberMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Update Confetti
    let confettiDirty = false;
    for (let i = 0; i < MAX_CONFETTI; i++) {
      const c = this.confetti[i];
      if (!c.active) continue;
      confettiDirty = true;
      c.age += dt;
      if (c.age >= c.maxAge) {
        c.active = false;
        _dummy.position.set(0, -50, 0);
        _dummy.scale.setScalar(0);
        _dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      c.vx *= 1 - Math.min(1, 1.8 * dt);
      c.vz *= 1 - Math.min(1, 1.8 * dt);
      c.vy -= 7.5 * gravityMul * dt;
      c.vy = Math.max(c.vy, -3.2 * gravityMul);

      c.x += c.vx * dt + Math.sin(c.age * 9 + i) * 0.8 * dt;
      c.y += c.vy * dt;
      c.z += c.vz * dt;
      c.rx += c.vrx * dt;
      c.ry += c.vry * dt;
      c.rz += c.vrz * dt;

      const t = c.age / c.maxAge;
      const sc = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
      _dummy.position.set(c.x, c.y, c.z);
      _dummy.rotation.set(c.rx, c.ry, c.rz);
      _dummy.scale.setScalar(sc);
      _dummy.updateMatrix();
      this.confettiMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (confettiDirty) {
      this.confettiMesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Shockwave Rings
    for (const r of this.rings) {
      if (r.age >= r.maxAge) continue;
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.mesh.visible = false;
        continue;
      }
      const t = r.age / r.maxAge;
      const easeOut = 1 - Math.pow(1 - t, 3);
      const sc = THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut);
      r.mesh.scale.setScalar(sc);
      r.material.opacity = (1 - t) * 0.88;
    }

    // 5. Strike Beams
    for (const b of this.beams) {
      if (b.age >= b.maxAge) continue;
      b.age += dt;
      if (b.age >= b.maxAge) {
        b.mesh.visible = false;
        continue;
      }
      const t = b.age / b.maxAge;
      b.material.opacity = (1 - t) * 0.95;
      const w = THREE.MathUtils.lerp(1.4, 0.2, t);
      b.mesh.scale.x = w;
      b.mesh.scale.z = w;
    }

    // 6. Target Reticle Pulse
    if (this.targetReticle.visible) {
      this.reticlePulse += dt * 6;
      const s = 1 + Math.sin(this.reticlePulse) * 0.14;
      this.targetReticle.scale.setScalar(s);
      this.targetReticleMat.opacity = 0.55 + Math.sin(this.reticlePulse) * 0.25;
    }

    // 7. Smoke Puffs
    for (const p of this.puffs) {
      if (p.age >= p.maxAge) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.group.visible = false;
        continue;
      }
      const t = p.age / p.maxAge;
      p.group.position.x += p.vx * (1 - t * 0.7) * dt;
      p.group.position.y += p.vy * dt;
      p.group.position.z += p.vz * dt;
      const grow =
        t < 0.25
          ? THREE.MathUtils.lerp(0.25, p.baseScale, t / 0.25)
          : THREE.MathUtils.lerp(p.baseScale, 0.01, (t - 0.25) / 0.75);
      p.group.scale.setScalar(grow);
    }

    // 8. Flying 3D Keycaps
    for (const cap of this.flyingCaps) {
      if (!cap.active) continue;
      cap.age += dt;
      if (cap.age >= cap.maxAge) {
        cap.active = false;
        cap.group.visible = false;
        continue;
      }
      cap.vy -= 18 * gravityMul * dt;
      cap.group.position.x += cap.vx * dt;
      cap.group.position.y += cap.vy * dt;
      cap.group.position.z += cap.vz * dt;
      cap.group.rotation.x += cap.vrx * dt;
      cap.group.rotation.y += cap.vry * dt;
      cap.group.rotation.z += cap.vrz * dt;
    }
  }

  public clearCombatDebris() {
    for (const s of this.activeShards) {
      this.root.remove(s.mesh);
      s.material.dispose();
    }
    this.activeShards = [];

    for (let i = 0; i < MAX_EMBERS; i++) {
      this.embers[i].active = false;
      _dummy.position.set(0, -50, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.emberMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.emberMesh.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      r.age = r.maxAge;
      r.mesh.visible = false;
    }
    for (const b of this.beams) {
      b.age = b.maxAge;
      b.mesh.visible = false;
    }
    for (const p of this.puffs) {
      p.age = p.maxAge;
      p.group.visible = false;
    }
    for (const cap of this.flyingCaps) {
      cap.active = false;
      cap.group.visible = false;
    }
  }

  public dispose() {
    for (const s of this.activeShards) {
      this.root.remove(s.mesh);
      s.material.dispose();
    }
    this.activeShards = [];
    this.emberMesh.geometry.dispose();
    (this.emberMesh.material as THREE.Material).dispose();
    this.confettiMesh.geometry.dispose();
    (this.confettiMesh.material as THREE.Material).dispose();
  }
}
