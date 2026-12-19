import * as THREE from 'three';
import type { WorldTheme } from './worldThemes';
import {
  KEYBOARD_ROOT_POS,
  KEYBOARD_ROOT_TILT,
  KeySpec,
  PLATE_D,
  ROW_TOTAL_W,
  getKeyboardLayout,
  isAlphaNumeric,
} from './keyboard/keyboardLayout';
import { crackOverlay, legendTexture } from './keyboard/keyboardTextures';
import { FxKit, mesh } from './keyboard/skinCommon';
import type { DamageKind, KeyboardSkinDef, SkinRuntime, SwitchMaterials } from './keyboard/skinCommon';
import { createSkin } from './keyboard/skins';

export type { KeySpec } from './keyboard/keyboardLayout';

interface KeyInstance {
  spec: KeySpec;
  group: THREE.Group;
  movingGroup: THREE.Group;
  capMesh: THREE.Mesh | null;
  material: THREE.MeshStandardMaterial | null;
  legendMat: THREE.MeshBasicMaterial | null;
  ledMat: THREE.MeshStandardMaterial;
  stemMat: THREE.MeshStandardMaterial | null;
  damage: DamageKind;
  topY: number;
  baseColor: THREE.Color;
  litColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
  litEmissive: THREE.Color;
  legendBase: THREE.Color;
  legendLit: THREE.Color;
  pressDepth: number;
  pressVelocity: number;
  flashTimer: number;
  errorTimer: number;
  ripple: number;
  rippleDelay: number;
  isTarget: boolean;
}

interface BuiltSkin {
  def: KeyboardSkinDef;
  group: THREE.Group;
  keys: Map<string, KeyInstance>;
  list: KeyInstance[];
  pickables: THREE.Object3D[];
  spacebar: KeyInstance | null;
  runtime: SkinRuntime;
  fx: FxKit;
  plateGlow: THREE.Material;
  switchMats: SwitchMaterials;
  accent: THREE.Color;
  ledIdle: THREE.Color;
  underglow: THREE.Color;
  lastSpaceLabel: string;
}

const ERROR_RED = new THREE.Color(0xff141e);
const ERROR_CAP = new THREE.Color(0xc81820);
const BLACK = new THREE.Color(0x000000);
const FLASH_CAP = new THREE.Color(0x09090b);

const _q = new THREE.Quaternion();
const _camLocal = new THREE.Quaternion();

// Shared switch geometry (identical mechanical switch on every board)
const switchBaseGeo = new THREE.BoxGeometry(0.32, 0.08, 0.32);
const switchCollarGeo = new THREE.BoxGeometry(0.24, 0.055, 0.24);
const stemBarHGeo = new THREE.BoxGeometry(0.14, 0.07, 0.042);
const stemBarVGeo = new THREE.BoxGeometry(0.042, 0.07, 0.14);
const springGeo = new THREE.TorusGeometry(0.05, 0.008, 4, 14);
const padGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.012, 10);
const ledLensGeo = new THREE.BoxGeometry(0.18, 0.02, 0.08);

export class KeyboardRig {
  public readonly root = new THREE.Group();
  private maxAnisotropy = 1;
  private skins = new Map<WorldTheme, BuiltSkin>();
  private active!: BuiltSkin;
  private theme: WorldTheme = 'clean';
  private currentTargetId = '';
  private legendGeoCache = new Map<string, THREE.PlaneGeometry>();

  private pressLight: THREE.PointLight;
  private fillLight: THREE.PointLight;
  private pressLightLevel = 0;
  private pressLightError = false;

  private flashMode = false;
  private fxEnabled = true;
  private clock = 0;
  private impactGlow = 0;
  private prewarmQueued = false;

  constructor(maxAnisotropy: number, theme: WorldTheme = 'clean') {
    this.maxAnisotropy = maxAnisotropy;
    this.root.position.set(...KEYBOARD_ROOT_POS);
    this.root.rotation.x = KEYBOARD_ROOT_TILT;

    // Constant light rig (never added/removed → no shader recompiles on theme switch)
    this.pressLight = new THREE.PointLight(0xff6a1f, 0, 4.5, 2);
    this.pressLight.position.set(0, 0.6, 0);
    this.root.add(this.pressLight);
    this.fillLight = new THREE.PointLight(0xff6a1f, 0, 7, 2);
    this.fillLight.position.set(0, 0.9, 2.3);
    this.root.add(this.fillLight);

    this.setTheme(theme);
  }

  /* ------------------------------------------------------------ */
  /* Theme switching                                               */
  /* ------------------------------------------------------------ */
  public setTheme(theme: WorldTheme) {
    this.theme = theme;
    let built = this.skins.get(theme);
    if (!built) {
      built = this.buildSkin(theme);
      this.skins.set(theme, built);
    }
    for (const [id, s] of this.skins) {
      s.group.visible = id === theme;
      if (id !== theme) s.fx.clear();
    }
    this.active = built;
    built.fx.enabled = this.fxEnabled;
    built.fx.group.visible = this.fxEnabled;

    // carry the current target over to the new board
    for (const inst of built.list) {
      inst.isTarget = inst.spec.id === this.currentTargetId;
      inst.flashTimer = 0;
      inst.errorTimer = 0;
      inst.ripple = 0;
    }
    this.pressLight.color.copy(built.accent);
    this.fillLight.color.copy(built.underglow);

    this.queuePrewarm();
  }

  public getTheme() {
    return this.theme;
  }

  /** Accent colour of the active board (used for strike beams etc.) */
  public getAccentColor(): number {
    return this.active.def.palette.accent;
  }

  /** Build the remaining boards during idle time so switching is instant. */
  private queuePrewarm() {
    if (this.prewarmQueued) return;
    this.prewarmQueued = true;
    const order: WorldTheme[] = ['clean', 'volcano', 'forest', 'moon', 'factory'];
    const idle =
      (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
        .requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 400));
    const step = () => {
      const next = order.find((t) => !this.skins.has(t));
      if (!next) return;
      const built = this.buildSkin(next);
      built.group.visible = false;
      this.skins.set(next, built);
      idle(step, { timeout: 2500 });
    };
    window.setTimeout(() => idle(step, { timeout: 2500 }), 1500);
  }

  private buildSkin(theme: WorldTheme): BuiltSkin {
    const def = createSkin(theme, this.maxAnisotropy);
    const group = new THREE.Group();
    group.name = `keyboard-${theme}`;
    this.root.add(group);

    const fx = new FxKit();
    group.add(fx.group);

    const runtime = def.buildFrame(group, fx);

    // switch plate + under-key glow
    const plate = mesh(
      new THREE.BoxGeometry(ROW_TOTAL_W + 0.18, 0.024, PLATE_D - 0.02),
      def.plateMaterial(),
      group,
      [0, -0.014, 0],
    );
    plate.castShadow = false;
    const plateGlow = def.plateGlowMaterial();
    const glowGeo = new THREE.PlaneGeometry(ROW_TOTAL_W + 0.1, PLATE_D - 0.06);
    glowGeo.rotateX(-Math.PI / 2);
    mesh(glowGeo, plateGlow, group, [0, 0.003, 0], undefined, undefined, false);

    const switchMats = def.switchMaterials();
    const built: BuiltSkin = {
      def,
      group,
      keys: new Map(),
      list: [],
      pickables: [],
      spacebar: null,
      runtime,
      fx,
      plateGlow,
      switchMats,
      accent: new THREE.Color(def.palette.accent),
      ledIdle: new THREE.Color(def.palette.ledIdle),
      underglow: new THREE.Color(def.palette.underglow),
      lastSpaceLabel: '',
    };

    getKeyboardLayout().forEach((spec, index) => this.buildKey(built, spec, index));
    return built;
  }

  private legendGeo(w: number, d: number) {
    const key = `${w.toFixed(3)}x${d.toFixed(3)}`;
    let g = this.legendGeoCache.get(key);
    if (!g) {
      g = new THREE.PlaneGeometry(w, d);
      g.rotateX(-Math.PI / 2);
      this.legendGeoCache.set(key, g);
    }
    return g;
  }

  private buildKey(built: BuiltSkin, spec: KeySpec, index: number) {
    const { def, switchMats } = built;
    const damage: DamageKind = def.missing.has(spec.id)
      ? 'missing_cap'
      : def.cracked.has(spec.id)
        ? 'cracked'
        : 'none';

    const group = new THREE.Group();
    group.position.set(spec.xCenter, 0.02, spec.zCenter);

    // static switch housing on the plate
    const base = new THREE.Mesh(switchBaseGeo, switchMats.housing);
    base.position.y = 0.025;
    group.add(base);
    const collar = new THREE.Mesh(switchCollarGeo, switchMats.housing);
    collar.position.y = 0.072;
    group.add(collar);

    const ledMat = new THREE.MeshStandardMaterial({
      color: def.palette.ledIdle,
      emissive: def.palette.ledIdle,
      emissiveIntensity: def.palette.ledIdleIntensity,
      roughness: 0.25,
      toneMapped: false,
    });
    const led = new THREE.Mesh(ledLensGeo, ledMat);
    led.position.set(0, 0.068, -0.115);
    group.add(led);

    const movingGroup = new THREE.Group();
    group.add(movingGroup);

    let stemMat: THREE.MeshStandardMaterial | null = null;
    const stemGroup = new THREE.Group();
    stemGroup.position.y = 0.115;
    if (damage === 'missing_cap') {
      // exposed switch: per-key stem material so it can light up
      stemMat = switchMats.stem.clone();
      stemGroup.add(new THREE.Mesh(stemBarHGeo, stemMat), new THREE.Mesh(stemBarVGeo, stemMat));
      for (const [ox, oz] of [[-0.14, 0.13], [0.14, -0.13]]) {
        const pad = new THREE.Mesh(padGeo, switchMats.pad);
        pad.position.set(ox, 0.0, oz);
        group.add(pad);
      }
      for (let k = 0; k < 3; k++) {
        const s = new THREE.Mesh(springGeo, switchMats.metal);
        s.rotation.x = Math.PI / 2;
        s.position.y = 0.09 + k * 0.016;
        movingGroup.add(s);
      }
      def.decorateBrokenSwitch(group, spec, switchMats);
      collar.userData.keyId = spec.id;
      collar.userData.typeChar = spec.typeChar;
      base.userData.keyId = spec.id;
      base.userData.typeChar = spec.typeChar;
      built.pickables.push(collar, base);
    } else {
      stemGroup.add(new THREE.Mesh(stemBarHGeo, switchMats.stem), new THREE.Mesh(stemBarVGeo, switchMats.stem));
    }
    movingGroup.add(stemGroup);

    let capMesh: THREE.Mesh | null = null;
    let material: THREE.MeshStandardMaterial | null = null;
    let legendMat: THREE.MeshBasicMaterial | null = null;
    let topY = 0.2;
    const baseColor = new THREE.Color(0xffffff);
    const litColor = new THREE.Color(0xffffff);
    const baseEmissive = new THREE.Color(0x000000);
    const litEmissive = new THREE.Color(def.palette.accent);
    const legendBase = new THREE.Color(0xffffff);
    const legendLit = new THREE.Color(def.palette.accentHot);
    let baseEmissiveIntensity = 0;

    if (damage !== 'missing_cap') {
      const cap = def.buildCap(spec, damage, index);
      material = cap.material;
      topY = cap.legendY;
      const capGroup = new THREE.Group();
      capGroup.rotation.set(cap.restRotX, 0, cap.restRotZ);
      movingGroup.add(capGroup);

      capMesh = new THREE.Mesh(cap.geometry, material);
      capMesh.position.y = cap.capY;
      capMesh.castShadow = true;
      capMesh.receiveShadow = true;
      capMesh.userData.keyId = spec.id;
      capMesh.userData.typeChar = spec.typeChar;
      capGroup.add(capMesh);
      built.pickables.push(capMesh);

      baseColor.copy(material.color);
      litColor.copy(material.color).lerp(new THREE.Color(def.palette.accent), cap.litMix);
      baseEmissive.setHex(cap.baseEmissive);
      baseEmissiveIntensity = cap.baseEmissiveIntensity;
      litEmissive.setHex(cap.litEmissive);
      legendBase.setHex(cap.legendColor);
      legendLit.setHex(cap.legendLit);

      const isSpace = spec.id === 'SPACE';
      if (spec.label || isSpace) {
        const aspect = isSpace ? 8 : Math.max(1, Math.round((cap.legendW / cap.legendD) * 2) / 2);
        legendMat = new THREE.MeshBasicMaterial({
          map: legendTexture(spec.label, def.legendFont, aspect, this.maxAnisotropy, isSpace),
          color: legendBase,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        });
        const legend = new THREE.Mesh(this.legendGeo(cap.legendW, cap.legendD), legendMat);
        legend.position.y = cap.legendY;
        legend.renderOrder = 2;
        capGroup.add(legend);
      }
      if (cap.crackSeed) {
        const crackMat = new THREE.MeshBasicMaterial({
          map: crackOverlay(this.maxAnisotropy, cap.crackSeed),
          color: def.id === 'volcano' ? 0xffa040 : 0x0c0c0e,
          transparent: true,
          opacity: def.id === 'volcano' ? 1 : 0.85,
          depthWrite: false,
          toneMapped: def.id !== 'volcano',
          blending: def.id === 'volcano' ? THREE.AdditiveBlending : THREE.NormalBlending,
          polygonOffset: true,
          polygonOffsetFactor: -4,
          polygonOffsetUnits: -4,
        });
        const crack = new THREE.Mesh(this.legendGeo(spec.keyW * 0.8, spec.keyD * 0.78), crackMat);
        crack.position.y = cap.legendY + 0.001;
        crack.renderOrder = 3;
        capGroup.add(crack);
      }
    } else {
      topY = 0.17;
    }

    const inst: KeyInstance = {
      spec,
      group,
      movingGroup,
      capMesh,
      material,
      legendMat,
      ledMat,
      stemMat,
      damage,
      topY,
      baseColor,
      litColor,
      baseEmissive,
      baseEmissiveIntensity,
      litEmissive,
      legendBase,
      legendLit,
      pressDepth: 0,
      pressVelocity: 0,
      flashTimer: 0,
      errorTimer: 0,
      ripple: 0,
      rippleDelay: 0,
      isTarget: false,
    };
    if (spec.id === 'SPACE') built.spacebar = inst;
    built.keys.set(spec.id, inst);
    built.list.push(inst);
    built.group.add(group);
  }

  /* ------------------------------------------------------------ */
  /* Public API (unchanged contract)                               */
  /* ------------------------------------------------------------ */
  public getPickableObjects(): THREE.Object3D[] {
    return this.active.pickables;
  }

  public setTargetKey(char: string) {
    const normalized = char === ' ' ? 'SPACE' : char.toUpperCase();
    this.currentTargetId = normalized;
    for (const inst of this.active.list) inst.isTarget = inst.spec.id === normalized;
  }

  public setSpacebarKeyLabel(char: string) {
    const upper = char === ' ' ? 'SPC' : char.toUpperCase();
    const built = this.active;
    const mat = built.spacebar?.legendMat;
    if (!mat || upper === built.lastSpaceLabel) return;
    built.lastSpaceLabel = upper;
    mat.map = legendTexture(upper, built.def.legendFont, 8, this.maxAnisotropy, true);
    mat.needsUpdate = true;
  }

  public setFxEnabled(enabled: boolean) {
    this.fxEnabled = enabled;
    for (const s of this.skins.values()) {
      s.fx.enabled = enabled;
      s.fx.group.visible = enabled;
      if (!enabled) s.fx.clear();
    }
  }

  public triggerKeyPress(char: string, isCorrect: boolean) {
    const upper = char === ' ' ? 'SPACE' : char.toUpperCase();
    const built = this.active;
    const inst = built.keys.get(upper);
    if (inst) {
      inst.pressDepth = 0.088;
      inst.pressVelocity = -0.35;
      if (isCorrect) {
        inst.flashTimer = 0.32;
        this.impactGlow = Math.min(1, this.impactGlow + 0.55);
      } else {
        inst.errorTimer = 0.36;
      }
      // light ripple through neighbouring switches
      for (const other of built.list) {
        const dx = other.spec.xCenter - inst.spec.xCenter;
        const dz = other.spec.zCenter - inst.spec.zCenter;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d < 1.9 && other !== inst) {
          other.rippleDelay = d * 0.09;
          other.ripple = 1 - d / 1.9;
        }
      }
      // key-following light flare
      this.pressLight.position.set(inst.spec.xCenter, 0.55, inst.spec.zCenter + 0.15);
      this.pressLightLevel = 1;
      this.pressLightError = !isCorrect;
      if (this.fxEnabled) {
        built.runtime.onPress(inst.spec.xCenter, inst.topY + 0.02 - 0.0, inst.spec.zCenter, isCorrect);
      }
    }
    if (built.spacebar && upper !== 'SPACE') {
      built.spacebar.pressDepth = Math.max(built.spacebar.pressDepth, 0.02);
    }
  }

  public triggerExplosionRipple() {
    this.impactGlow = 1;
    const built = this.active;
    const letterKeys = built.list.filter((k) => isAlphaNumeric(k.spec.id));
    for (let i = 0; i < 8; i++) {
      const pick = letterKeys[Math.floor(Math.random() * letterKeys.length)];
      if (pick) {
        pick.flashTimer = Math.max(pick.flashTimer, 0.2 + Math.random() * 0.16);
        pick.pressDepth = Math.max(pick.pressDepth, 0.044);
        pick.pressVelocity = -0.15;
        if (i < 3 && this.fxEnabled) {
          built.runtime.onPress(pick.spec.xCenter, pick.topY + 0.02, pick.spec.zCenter, true, true);
        }
      }
    }
    this.pressLight.position.set(0, 0.8, 0.2);
    this.pressLightLevel = 1.6;
    this.pressLightError = false;
  }

  public resetHighlights() {
    this.currentTargetId = '';
    for (const inst of this.active.list) {
      inst.isTarget = false;
      inst.flashTimer = 0;
      inst.errorTimer = 0;
      inst.ripple = 0;
    }
  }

  public getKeyWorldPosition(char: string, out: THREE.Vector3): boolean {
    const normalized = char === ' ' ? 'SPACE' : char.toUpperCase();
    const inst = this.active.keys.get(normalized);
    if (!inst) return false;
    inst.group.getWorldPosition(out);
    out.y += 0.14;
    return true;
  }

  public setFlashMode(active: boolean) {
    this.flashMode = active;
  }

  /* ------------------------------------------------------------ */
  /* Per-frame update                                              */
  /* ------------------------------------------------------------ */
  public update(dt: number, camera?: THREE.Camera) {
    this.clock += dt;
    this.impactGlow = Math.max(0, this.impactGlow - dt * 3.2);
    const built = this.active;
    const pal = built.def.palette;
    const t = this.clock;

    const stiffness = 480;
    const damping = 26;

    for (const inst of built.list) {
      const displacement = inst.pressDepth;
      const accel = -stiffness * displacement - damping * inst.pressVelocity;
      inst.pressVelocity += accel * dt;
      inst.pressDepth = Math.max(-0.014, Math.min(0.11, inst.pressDepth + inst.pressVelocity * dt));
      inst.movingGroup.position.y = -inst.pressDepth;

      if (inst.flashTimer > 0) inst.flashTimer = Math.max(0, inst.flashTimer - dt);
      if (inst.errorTimer > 0) inst.errorTimer = Math.max(0, inst.errorTimer - dt);
      if (inst.rippleDelay > 0) inst.rippleDelay -= dt;
      else if (inst.ripple > 0) inst.ripple = Math.max(0, inst.ripple - dt * 2.4);

      inst.movingGroup.position.x =
        inst.errorTimer > 0 ? Math.sin(t * 75) * 0.025 * (inst.errorTimer / 0.36) : 0;

      const mat = inst.material;
      if (this.flashMode) {
        if (mat) {
          mat.color.copy(FLASH_CAP);
          mat.emissive.copy(BLACK);
          mat.emissiveIntensity = 0;
        }
        if (inst.legendMat) inst.legendMat.color.setRGB(0.1, 0.1, 0.1);
        inst.ledMat.emissiveIntensity = 0;
        continue;
      }

      const ripple = inst.rippleDelay > 0 ? 0 : inst.ripple;
      // idle RGB wave sweeping across the switches
      const wave = 0.72 + 0.28 * Math.sin(t * 2.1 - inst.spec.xCenter * 0.7 + inst.spec.zCenter * 0.4);

      if (inst.errorTimer > 0) {
        const k = inst.errorTimer / 0.36;
        if (mat) {
          mat.color.copy(inst.baseColor).lerp(ERROR_CAP, 0.7 * k + 0.2);
          mat.emissive.copy(ERROR_RED);
          mat.emissiveIntensity = 0.9 * k;
        }
        if (inst.legendMat) inst.legendMat.color.copy(ERROR_RED).multiplyScalar(1.4);
        if (inst.stemMat) {
          inst.stemMat.emissive.copy(ERROR_RED);
          inst.stemMat.emissiveIntensity = 2 * k;
        }
        inst.ledMat.emissive.copy(ERROR_RED);
        inst.ledMat.emissiveIntensity = 2.4 * k;
        continue;
      }

      const target = inst.isTarget ? 0.75 + Math.sin(t * 6.5) * 0.2 : 0;
      const flash = inst.flashTimer > 0 ? inst.flashTimer / 0.32 : 0;
      const lit = Math.min(1, Math.max(target, flash));

      if (mat) {
        mat.color.copy(inst.baseColor).lerp(inst.litColor, lit);
        if (lit > 0.001 || ripple > 0.001) {
          mat.emissive.copy(inst.litEmissive);
          mat.emissiveIntensity = Math.max(inst.baseEmissiveIntensity * 0.6, lit * (0.7 + flash * 0.6) + ripple * 0.22);
        } else {
          mat.emissive.copy(inst.baseEmissive);
          mat.emissiveIntensity = inst.baseEmissiveIntensity * (built.def.id === 'volcano' ? 0.85 + 0.25 * wave : 1);
        }
      }
      if (inst.legendMat) {
        inst.legendMat.color.copy(inst.legendBase).lerp(inst.legendLit, lit);
        if (lit > 0) inst.legendMat.color.multiplyScalar(1 + lit * 0.6);
      }
      if (inst.stemMat) {
        inst.stemMat.emissive.copy(built.accent);
        inst.stemMat.emissiveIntensity = 0.8 + lit * 2.5 + ripple;
      }
      if (lit > 0.001 || ripple > 0.001) {
        inst.ledMat.emissive.copy(built.accent);
        inst.ledMat.emissiveIntensity = pal.ledIdleIntensity + lit * 2.2 + ripple * 1.8;
      } else {
        inst.ledMat.emissive.copy(built.ledIdle);
        inst.ledMat.emissiveIntensity = pal.ledIdleIntensity * wave * (inst.damage === 'missing_cap' ? 1.8 : 1);
      }
    }

    // under-key glow
    const glowMat = built.plateGlow;
    if (glowMat instanceof THREE.MeshBasicMaterial) {
      const lvl = this.flashMode
        ? 0
        : pal.underglowIntensity * (0.75 + 0.25 * Math.sin(t * 1.8)) + this.impactGlow * 0.6;
      glowMat.color.copy(built.underglow).multiplyScalar(lvl);
    }

    // lights
    this.pressLightLevel *= Math.exp(-7 * dt);
    this.pressLight.color.copy(this.pressLightError ? ERROR_RED : built.accent);
    this.pressLight.intensity = this.flashMode ? 0 : pal.lightIntensity * this.pressLightLevel;
    this.fillLight.intensity = this.flashMode ? 0 : pal.fillIntensity * (0.8 + this.impactGlow * 0.9);

    built.runtime.update(dt, t, this.flashMode ? 0 : this.impactGlow);

    if (camera) {
      this.root.getWorldQuaternion(_q);
      _camLocal.copy(_q).invert().multiply(camera.quaternion);
    }
    built.fx.update(dt, _camLocal);
  }

  public dispose() {
    for (const s of this.skins.values()) s.fx.dispose();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const m = obj.material as THREE.Material | THREE.Material[];
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
  }
}
