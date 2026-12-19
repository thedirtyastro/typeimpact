import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createLetterExtrudeGeometry } from './glyphShapes';
import { fractureGeometry, FractureShard } from './meshFracture';
import { KeyboardRig } from './keyboardRig';
import { ParticleSystem } from './particleSystem';
import { getCastCharcoalMaps, getFloorTextureSet } from './proceduralTextures';
import {
  WORLD_THEMES,
  WorldEnvironment,
  WorldTheme,
} from './worldThemes';
import { getComboStageTier } from '../game/rules';

export type GraphicsQuality = 'high' | 'balanced';

interface CachedLetterAsset {
  geometry: THREE.BufferGeometry;
  width: number;
  shards: FractureShard[];
}

interface ActiveLetterMesh {
  char: string;
  mesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  shadowDisc: THREE.Mesh;
  localX: number;
  worldX: number;
  worldY: number;
  worldZ: number;
  alive: boolean;
  entranceT: number;
}

const _projVec = new THREE.Vector3();
const _targetWorldPos = new THREE.Vector3();
const _keyOriginPos = new THREE.Vector3();
const _letterImpactPos = new THREE.Vector3();
const _pointerNdc = new THREE.Vector2();
const _bgCurrent = new THREE.Color(0xe2dad0);
const _bgTarget = new THREE.Color(0xe2dad0);
const _floorTintCurrent = new THREE.Color(0xffffff);
const _floorTintTarget = new THREE.Color(0xffffff);

const FLOOR_COMBO_TINTS = [0xffffff, 0xffece0, 0xf2d2e8, 0xd8c6ff];

function createSoftShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(12, 10, 10, 0.58)');
  grad.addColorStop(0.55, 'rgba(12, 10, 10, 0.25)');
  grad.addColorStop(1, 'rgba(12, 10, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class StageScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private raycaster = new THREE.Raycaster();
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;
  private keyLight: THREE.DirectionalLight;
  private keyboard: KeyboardRig;
  private kbShadowMesh: THREE.Mesh;
  private particles: ParticleSystem;
  private worldEnv: WorldEnvironment;
  private letterCache = new Map<string, CachedLetterAsset>();
  private pmrem: THREE.PMREMGenerator;
  private envMaps = new Map<WorldTheme, THREE.Texture>();

  private wordGroup = new THREE.Group();
  private activeLetters: ActiveLetterMesh[] = [];
  private activeWord = '';
  private activeLetterIndex = -1;
  private wordScale = 1;

  private floorMaterial: THREE.MeshStandardMaterial;
  private shadowDiscMat: THREE.MeshBasicMaterial;
  private shadowDiscGeo: THREE.PlaneGeometry;
  private impactLight: THREE.PointLight;
  private impactLightIntensity = 0;

  private baseCamPos = new THREE.Vector3(0, 5.2, 11.75);
  private targetCamPos = new THREE.Vector3(0, 5.2, 11.75);
  private baseCamLook = new THREE.Vector3(0, 1.08, 0.85);
  private targetCamLook = new THREE.Vector3(0, 1.08, 0.85);

  private worldTheme: WorldTheme = 'clean';
  private graphicsQuality: GraphicsQuality = 'high';
  private showKeyboard = true;
  private showcaseMode = true;
  private particlesEnabled = true;
  private keyboardFxEnabled = true;
  private screenShakeEnabled = true;
  private trauma = 0;
  private errorRecoil = 0;
  private comboTier: 0 | 1 | 2 | 3 = 0;
  private flashActive = false;
  private hoverClock = 0;
  private disposed = false;
  private loopStarted = false;
  private frameId = 0;
  private lastTime = performance.now();

  constructor(container: HTMLElement) {
    this.container = container;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.dataset.testid = 'game-canvas';
    container.appendChild(this.renderer.domElement);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const initialMeta = WORLD_THEMES.clean;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initialMeta.skyColors[0]);
    this.scene.fog = new THREE.FogExp2(initialMeta.skyColors[0], 0.017);

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.envMaps.set('clean', roomEnv);
    this.scene.environment = roomEnv;

    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseCamLook);

    const hemi = new THREE.HemisphereLight(0xfff6ec, 0x736966, 0.98);
    this.scene.add(hemi);

    this.keyLight = new THREE.DirectionalLight(0xfff5e8, 2.25);
    this.keyLight.position.set(6.5, 11.5, 7.5);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 28;
    this.keyLight.shadow.camera.left = -8;
    this.keyLight.shadow.camera.right = 8;
    this.keyLight.shadow.camera.top = 7;
    this.keyLight.shadow.camera.bottom = -7;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    const rimLight = new THREE.DirectionalLight(0xdce6ff, 0.9);
    rimLight.position.set(-6, 5.5, -7);
    this.scene.add(rimLight);

    this.impactLight = new THREE.PointLight(0xff5218, 0, 15, 1.5);
    this.impactLight.position.set(0, 2.4, 0.5);
    this.scene.add(this.impactLight);

    const initialFloorSet = getFloorTextureSet('clean', this.maxAnisotropy);
    this.floorMaterial = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: initialFloorSet.map,
      bumpMap: initialFloorSet.bumpMap,
      bumpScale: 0.028,
      roughnessMap: initialFloorSet.roughnessMap,
      roughness: 0.88,
      metalness: 0.05,
    });
    const floorGeo = new THREE.PlaneGeometry(80, 60);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMaterial);
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);

    this.worldEnv = new WorldEnvironment(this.maxAnisotropy);
    this.scene.add(this.worldEnv.root);

    const shadowTex = createSoftShadowTexture();
    this.shadowDiscMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.shadowDiscGeo = new THREE.PlaneGeometry(2.4, 1.55);
    this.shadowDiscGeo.rotateX(-Math.PI / 2);

    const kbShadowGeo = new THREE.PlaneGeometry(10.2, 3.8);
    kbShadowGeo.rotateX(-Math.PI / 2);
    this.kbShadowMesh = new THREE.Mesh(kbShadowGeo, this.shadowDiscMat);
    this.kbShadowMesh.position.set(0, 0.015, 3.35);
    this.scene.add(this.kbShadowMesh);

    this.keyboard = new KeyboardRig(this.maxAnisotropy);
    this.scene.add(this.keyboard.root);

    this.particles = new ParticleSystem(this.maxAnisotropy);
    this.scene.add(this.particles.root);

    this.scene.add(this.wordGroup);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    this.lastTime = performance.now();
  }

  public startLoop() {
    if (this.loopStarted || this.disposed) return;
    this.loopStarted = true;
    this.lastTime = performance.now();
    this.tick();
  }

  private handleResize = () => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private updateCameraTargets() {
    if (!this.showKeyboard) {
      this.targetCamPos.set(0, 3.9, 12.6);
      this.targetCamLook.set(0, 1.45, -0.55);
    } else if (this.showcaseMode) {
      this.targetCamPos.set(0, 4.8, 12.1);
      this.targetCamLook.set(0, 1.15, 0.5);
    } else {
      this.targetCamPos.set(0, 5.2, 11.75);
      this.targetCamLook.set(0, 1.08, 0.85);
    }
  }

  /**
   * Theme-matched reflection environment so the keyboard's metals, caps and
   * frames pick up the colour of the world they sit in.
   */
  private getThemeEnvironment(theme: WorldTheme): THREE.Texture {
    const hit = this.envMaps.get(theme);
    if (hit) return hit;
    const presets: Record<Exclude<WorldTheme, 'clean'>, { top: number; mid: number; bottom: number; panels: Array<[number, number, number, number, number]> }> = {
      // panels: [color, intensity, x, y, z]
      volcano: { top: 0x2a0d08, mid: 0x7a2a12, bottom: 0xff5a10, panels: [[0xff6a20, 6, 0, -4, 0], [0xffa040, 3, 6, 1, -4], [0xff3a00, 4, -6, 0, 3]] },
      forest: { top: 0xd8ecd0, mid: 0x5a7a4a, bottom: 0x1a2a14, panels: [[0xfff2d0, 5, 4, 6, 2], [0x8ad860, 2, -6, 1, -2], [0x3a6a2a, 2, 0, -3, 5]] },
      moon: { top: 0x05070f, mid: 0x6a707c, bottom: 0x9a9ea8, panels: [[0xffffff, 8, -5, 5, 3], [0x5ac8ff, 4, 6, 2, -4], [0x2ee4ff, 2, 0, -2, 6], [0xd0d6e0, 3, 0, 1, 7]] },
      factory: { top: 0x5a4a40, mid: 0xa08470, bottom: 0x5a4c44, panels: [[0xffb040, 6, 0, 6, 0], [0xff8a20, 3, -6, 2, 3], [0xfff0d0, 3, 6, 3, -3], [0xffe0b0, 2.5, 0, 1, 7]] },
    };
    const p = presets[theme as Exclude<WorldTheme, 'clean'>];
    const envScene = new THREE.Scene();
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(20, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: {
          uTop: { value: new THREE.Color(p.top) },
          uMid: { value: new THREE.Color(p.mid) },
          uBot: { value: new THREE.Color(p.bottom) },
        },
        vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader:
          'uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(uMid, uTop, smoothstep(0.0, 0.7, h)) : mix(uMid, uBot, smoothstep(0.0, 0.6, -h)); gl_FragColor = vec4(c, 1.0); }',
      }),
    );
    envScene.add(sky);
    for (const [color, intensity, x, y, z] of p.panels) {
      const panel = new THREE.Mesh(
        new THREE.PlaneGeometry(4, 4),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }),
      );
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      envScene.add(panel);
    }
    const tex = this.pmrem.fromScene(envScene, 0.02).texture;
    envScene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
    this.envMaps.set(theme, tex);
    return tex;
  }

  public setWorldTheme(theme: WorldTheme) {
    this.worldTheme = theme;
    this.worldEnv.setTheme(theme);
    this.particles.setTheme(theme);
    this.keyboard.setTheme(theme);
    this.scene.environment = this.getThemeEnvironment(theme);

    const floorSet = getFloorTextureSet(theme, this.maxAnisotropy);
    this.floorMaterial.map = floorSet.map ?? null;
    this.floorMaterial.bumpMap = floorSet.bumpMap;
    this.floorMaterial.roughnessMap = floorSet.roughnessMap;
    this.floorMaterial.emissiveMap = floorSet.emissiveMap ?? null;
    this.floorMaterial.emissive.setHex(theme === 'volcano' ? 0xff4500 : 0x000000);
    this.floorMaterial.emissiveIntensity = theme === 'volcano' ? 1.1 : 0;
    this.floorMaterial.bumpScale = theme === 'clean' ? 0.025 : 0.042;
    this.floorMaterial.metalness = theme === 'factory' ? 0.24 : 0.05;
    this.floorMaterial.needsUpdate = true;
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    this.graphicsQuality = quality;
    const isHigh = quality === 'high';
    if (!this.isSoftwareGl) {
      this.renderer.setPixelRatio(
        isHigh
          ? Math.min(window.devicePixelRatio, 2)
          : Math.min(window.devicePixelRatio, 1.25),
      );
      this.renderer.shadowMap.enabled = isHigh;
      this.keyLight.castShadow = isHigh;
    }
    this.particles.setQualityScale(isHigh ? 1.0 : 0.6);
  }

  public setShowKeyboard(show: boolean) {
    this.showKeyboard = show;
    this.keyboard.root.visible = show;
    this.kbShadowMesh.visible = show;
    if (!show) {
      this.particles.setTargetReticlePosition(null);
    } else if (
      !this.showcaseMode &&
      this.activeLetterIndex >= 0 &&
      this.activeWord[this.activeLetterIndex]
    ) {
      this.highlightTarget(
        this.activeWord[this.activeLetterIndex],
        this.activeLetterIndex,
      );
    }
    this.updateCameraTargets();
  }

  public setShowcaseMode(active: boolean) {
    this.showcaseMode = active;
    if (active) {
      this.keyboard.resetHighlights();
      this.particles.setTargetReticlePosition(null);
      this.activeLetterIndex = -1;
    }
    this.updateCameraTargets();
  }

  public setWordVisible(visible: boolean) {
    this.wordGroup.visible = visible;
  }

  public setParticlesEnabled(enabled: boolean) {
    this.particlesEnabled = enabled;
    this.particles.root.visible = enabled;
    this.keyboard.setFxEnabled(enabled && this.keyboardFxEnabled);
  }

  public setKeyboardFxEnabled(enabled: boolean) {
    this.keyboardFxEnabled = enabled;
    this.keyboard.setFxEnabled(enabled && this.particlesEnabled);
  }

  public setScreenShakeEnabled(enabled: boolean) {
    this.screenShakeEnabled = enabled;
    if (!enabled) this.trauma = 0;
  }

  private getLetterAsset(char: string): CachedLetterAsset {
    const upper = char.toUpperCase();
    const cached = this.letterCache.get(upper);
    if (cached) return cached;

    const { geometry, width } = createLetterExtrudeGeometry(upper, 3.15);
    const shards = fractureGeometry(geometry);
    const asset: CachedLetterAsset = { geometry, width, shards };
    this.letterCache.set(upper, asset);
    return asset;
  }

  public setComboTier(combo: number) {
    this.comboTier = getComboStageTier(combo);
  }

  public setFlashActive(active: boolean) {
    this.flashActive = active;
    this.keyboard.setFlashMode(active);
  }

  public clearWord() {
    for (const item of this.activeLetters) {
      this.wordGroup.remove(item.mesh);
      this.wordGroup.remove(item.shadowDisc);
      item.material.dispose();
    }
    this.activeLetters = [];
    this.activeWord = '';
    this.activeLetterIndex = -1;
    this.keyboard.setTargetKey('');
    this.particles.setTargetReticlePosition(null);
  }

  public loadWord(word: string, instant = false) {
    this.clearWord();
    const clean = word.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return;

    this.activeWord = clean;
    this.activeLetterIndex = this.showcaseMode ? -1 : 0;

    // Compute a scale that keeps the full word inside ~85% of viewport width.
    // Each letter geometry is built at size 3.15 units; average glyph width ~2.2u.
    // We project a test point at the camera's current FOV to get world-units-per-pixel.
    const gap = 0.24;
    const assets = clean.split('').map((c) => this.getLetterAsset(c));
    const totalUnscaledW =
      assets.reduce((acc, a) => acc + a.width, 0) + gap * (assets.length - 1);

    // Approximate visible world width at the word's z-depth
    const wordZ = this.showcaseMode ? -2.45 : -0.85;
    const camDist = Math.abs(this.baseCamPos.z - wordZ);
    const halfFovRad = (this.camera.fov * Math.PI) / 360;
    const visibleHalfW = Math.tan(halfFovRad) * camDist * this.camera.aspect;
    const maxW = visibleHalfW * 2 * 0.82; // 82% of visible width

    const rawScale = this.showcaseMode ? 0.9 : 1.0;
    const fitScale = totalUnscaledW > 0 ? Math.min(rawScale, maxW / totalUnscaledW) : rawScale;
    this.wordScale = fitScale;
    this.wordGroup.scale.setScalar(this.wordScale);

    const zPos = wordZ;
    const themeMeta = WORLD_THEMES[this.worldTheme];
    const charcoalMaps = getCastCharcoalMaps(this.maxAnisotropy);

    let cursorX = -totalUnscaledW / 2;
    for (let i = 0; i < clean.length; i++) {
      const asset = assets[i];
      const cx = cursorX + asset.width / 2;
      cursorX += asset.width + gap;

      const mat = new THREE.MeshStandardMaterial({
        color: themeMeta.letterColor,
        roughness: 0.34,
        metalness: 0.42,
        bumpMap: charcoalMaps.bumpMap,
        bumpScale: 0.022,
        roughnessMap: charcoalMaps.roughnessMap,
        emissive: 0x000000,
        emissiveIntensity: 0,
      });

      const mesh = new THREE.Mesh(asset.geometry, mat);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(cx, instant ? 0 : 1.1, zPos);
      if (!instant) mesh.scale.setScalar(0.32);

      const shadowDisc = new THREE.Mesh(this.shadowDiscGeo, this.shadowDiscMat);
      shadowDisc.position.set(cx, 0.015, zPos + 0.14);
      shadowDisc.scale.set(asset.width * 0.55, 1, 1);

      this.wordGroup.add(mesh);
      this.wordGroup.add(shadowDisc);

      this.activeLetters.push({
        char: clean[i],
        mesh,
        material: mat,
        shadowDisc,
        localX: cx,
        worldX: cx * this.wordScale,
        worldY: 0,
        worldZ: zPos * this.wordScale,
        alive: true,
        entranceT: instant ? 1 : -i * 0.055,
      });
    }

    if (!instant) {
      this.particles.spawnRing(0, 0.03, zPos * this.wordScale, 0.6, 3.6, 0.42);
    }

    if (!this.showcaseMode) {
      this.highlightTarget(clean[0], 0);
    }
  }

  public highlightTarget(keyChar: string, letterIndex: number) {
    this.activeLetterIndex = letterIndex;
    if (!keyChar || this.showcaseMode) {
      this.keyboard.setTargetKey('');
      this.particles.setTargetReticlePosition(null);
      return;
    }
    this.keyboard.setTargetKey(keyChar);
    if (this.showKeyboard && this.keyboard.getKeyWorldPosition(keyChar, _targetWorldPos)) {
      this.particles.setTargetReticlePosition(_targetWorldPos);
    } else {
      this.particles.setTargetReticlePosition(null);
    }
  }

  public spaceAdvance(combo: number) {
    this.setComboTier(combo);
    this.keyboard.setSpacebarKeyLabel('SPC');
    this.keyboard.triggerKeyPress('SPACE', true);
    if (this.showKeyboard && this.keyboard.getKeyWorldPosition('SPACE', _keyOriginPos)) {
      _letterImpactPos.set(0, 1.3, -0.85);
      this.particles.spawnStrikeBeam(_keyOriginPos, _letterImpactPos, this.keyboard.getAccentColor());
    }
    this.particles.spawnRing(0, 0.03, -0.85, 0.5, 3.2, 0.36);
    this.worldEnv.triggerReaction('hit', 0.75);
    this.impactLight.color.setHex(0xff5218);
    this.impactLight.position.set(0, 1.8, 0.2);
    this.impactLightIntensity = 6;
    this.trauma = Math.min(1, this.trauma + 0.16);
  }

  public hitLetter(
    letterIndex: number,
    keyChar: string,
    combo: number,
    isWordComplete: boolean,
  ): { screenX: number; screenY: number } | null {
    this.setComboTier(combo);
    this.keyboard.setSpacebarKeyLabel(keyChar);
    this.keyboard.triggerKeyPress(keyChar, true);

    const item = this.activeLetters[letterIndex];
    let proj: { screenX: number; screenY: number } | null = null;

    if (item && item.alive) {
      item.alive = false;
      item.mesh.visible = false;
      item.shadowDisc.visible = false;

      if (this.showKeyboard && this.keyboard.getKeyWorldPosition(keyChar, _keyOriginPos)) {
        _letterImpactPos.set(item.worldX, 1.45 * this.wordScale, item.worldZ);
        this.particles.spawnStrikeBeam(
          _keyOriginPos,
          _letterImpactPos,
          combo >= 15 ? 0xffd27a : this.keyboard.getAccentColor(),
        );
      }

      const asset = this.getLetterAsset(item.char);
      _projVec.set(item.worldX, 0, item.worldZ);
      this.particles.spawnLetterFracture(
        asset.shards,
        _projVec,
        combo,
        this.worldTheme,
      );

      this.impactLight.color.setHex(this.keyboard.getAccentColor());
      this.impactLight.position.set(item.worldX, 2.0, item.worldZ + 0.6);
      this.impactLightIntensity = isWordComplete ? 12 : 7;

      _projVec.set(item.worldX, 1.85 * this.wordScale, item.worldZ);
      _projVec.project(this.camera);
      if (_projVec.z >= -1 && _projVec.z <= 1) {
        proj = {
          screenX: (_projVec.x + 1) * 0.5,
          screenY: (1 - _projVec.y) * 0.5,
        };
      }
    }

    this.worldEnv.triggerReaction(
      isWordComplete ? 'word_clear' : 'hit',
      Math.min(1.4, 0.8 + combo * 0.03),
    );

    if (isWordComplete) {
      this.trauma = Math.min(1, this.trauma + 0.54);
      this.keyboard.triggerExplosionRipple();
      this.particles.spawnWordClearEffects(
        0,
        -0.85 * this.wordScale,
        combo,
        false,
        this.worldTheme,
      );
    } else {
      this.trauma = Math.min(1, this.trauma + 0.24);
      const nextIdx = letterIndex + 1;
      const nextChar = this.activeWord[nextIdx] ?? '';
      this.highlightTarget(nextChar, nextIdx);
    }

    return proj;
  }

  public wrongKey(keyChar: string) {
    this.setComboTier(0);
    this.keyboard.setSpacebarKeyLabel(keyChar);
    this.keyboard.triggerKeyPress(keyChar, false);
    this.worldEnv.triggerReaction('error', 1);
    this.impactLight.color.setHex(0xff141e);
    this.impactLight.position.set(0, 2.2, 0.2);
    this.impactLightIntensity = 12;
    this.errorRecoil = 1.0;
    this.trauma = Math.min(1, this.trauma + 0.3);
    this.particles.spawnDangerBurst(0, -0.85 * this.wordScale);
  }

  public celebrateLevelComplete(failed = false) {
    this.clearWord();
    this.keyboard.resetHighlights();
    this.setComboTier(0);
    this.setFlashActive(false);
    this.particles.clearCombatDebris();
    if (failed) {
      this.particles.spawnDangerBurst(0, 0.2);
      this.impactLight.color.setHex(0xff141e);
      this.impactLightIntensity = 14;
      this.trauma = 0.55;
    } else {
      this.worldEnv.triggerReaction('word_clear', 1.4);
      this.particles.spawnWordClearEffects(0, 0.4, 12, true, this.worldTheme);
      this.trauma = 0.25;
    }
  }

  /**
   * Called on keydown with the physical KeyboardEvent.code so the correct
   * keycap animates regardless of layout (e.g. KeyS always presses S).
   * Falls back to the logical key character for validation.
   */
  public pressKeyByCode(code: string, logicalKey: string) {
    // Map KeyboardEvent.code → key id used in the layout
    const char = logicalKey === ' ' ? 'SPACE' : logicalKey.toUpperCase();
    this.keyboard.triggerKeyPress(char, true);
  }

  public releaseKeyByCode(_code: string) {
    // Key release is handled by the spring physics in KeyboardRig.update().
    // This is a no-op hook kept for future haptic/sound extension.
  }

  public pickKeyAtClientPos(clientX: number, clientY: number): string | null {
    if (!this.showKeyboard) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.keyboard.getPickableObjects(),
      false,
    );
    if (hits.length === 0) return null;
    const typeChar = hits[0].object.userData?.typeChar;
    return typeof typeChar === 'string' ? typeChar : null;
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.update(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync
        ? gl.getSyncParameter(sync, gl.SYNC_STATUS)
        : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    this.hoverClock += dt;

    if (this.errorRecoil > 0) {
      this.errorRecoil = Math.max(0, this.errorRecoil - dt * 3.8);
    }

    const themeMeta = WORLD_THEMES[this.worldTheme];

    // 1. Stage sky/fog color & bright floor tint multiplier (prevents double-darkening PBR floor textures)
    if (this.flashActive) {
      _bgCurrent.setHex(0xff540a);
      _floorTintCurrent.setHex(0xff540a);
    } else {
      _bgTarget.setHex(themeMeta.skyColors[this.comboTier]);
      _floorTintTarget.setHex(FLOOR_COMBO_TINTS[this.comboTier]);
      const colorDamp = 1 - Math.exp(-5.5 * dt);
      _bgCurrent.lerp(_bgTarget, colorDamp);
      _floorTintCurrent.lerp(_floorTintTarget, colorDamp);
    }

    (this.scene.background as THREE.Color).copy(_bgCurrent);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_bgCurrent);
    }
    this.floorMaterial.color.copy(_floorTintCurrent);
    if (this.worldTheme === 'volcano') {
      this.floorMaterial.emissiveIntensity =
        0.95 + Math.sin(this.hoverClock * 2.8) * 0.25;
    }

    // 2. Smooth camera position/look transition
    const camDamp = 1 - Math.exp(-7 * dt);
    this.baseCamPos.lerp(this.targetCamPos, camDamp);
    this.baseCamLook.lerp(this.targetCamLook, camDamp);

    const swayX = this.showcaseMode ? Math.sin(this.hoverClock * 0.55) * 0.55 : 0;

    // 3. Word letter entrance spring + active target hover + error recoil shudder
    const recoilOffset =
      this.errorRecoil > 0
        ? Math.sin(this.errorRecoil * Math.PI * 8) * 0.22 * this.errorRecoil
        : 0;

    for (let i = 0; i < this.activeLetters.length; i++) {
      const item = this.activeLetters[i];
      if (!item.alive) continue;

      if (item.entranceT < 1) {
        item.entranceT = Math.min(1, item.entranceT + dt * 5.4);
        if (item.entranceT > 0) {
          const t = item.entranceT;
          const ease = 1 - Math.pow(1 - t, 3);
          const overshoot =
            t < 0.75 ? ease : 1 + Math.sin((t - 0.75) * Math.PI * 4) * 0.045;
          item.mesh.position.y = THREE.MathUtils.lerp(1.05, 0, ease);
          item.mesh.scale.setScalar(THREE.MathUtils.lerp(0.32, 1, overshoot));
          item.shadowDisc.scale.y = THREE.MathUtils.lerp(0.4, 1, ease);
        }
      } else {
        const isCurrent = !this.showcaseMode && i === this.activeLetterIndex;
        const hoverY = isCurrent
          ? 0.1 + Math.sin(this.hoverClock * 7) * 0.045
          : this.showcaseMode
            ? Math.sin(this.hoverClock * 1.8 + i * 0.4) * 0.06
            : 0;
        item.mesh.position.y = hoverY;
        item.mesh.position.x = item.localX + recoilOffset;
        item.mesh.scale.setScalar(isCurrent ? 1.04 : 1.0);
      }

      if (this.flashActive) {
        item.material.color.setHex(0xffffff);
        item.material.emissive.setHex(0xffffff);
        item.material.emissiveIntensity = 0.9;
      } else if (this.errorRecoil > 0.25) {
        item.material.color.setHex(0x3a1416);
        item.material.emissive.setHex(0xff141e);
        item.material.emissiveIntensity = 0.45 * this.errorRecoil;
      } else if (!this.showcaseMode && i === this.activeLetterIndex) {
        item.material.color.setHex(themeMeta.letterColor);
        item.material.emissive.setHex(themeMeta.letterEmissiveHint);
        item.material.emissiveIntensity = 0.14 + Math.sin(this.hoverClock * 7) * 0.05;
      } else {
        item.material.color.setHex(themeMeta.letterColor);
        item.material.emissive.setHex(0x000000);
        item.material.emissiveIntensity = 0;
      }
    }

    // 4. Impact light decay
    if (this.impactLightIntensity > 0.01) {
      this.impactLightIntensity *= Math.exp(-14 * dt);
      this.impactLight.intensity = this.impactLightIntensity;
    } else {
      this.impactLight.intensity = 0;
    }

    // 5. Camera trauma shake
    if (this.screenShakeEnabled && this.trauma > 0.001) {
      this.trauma = Math.max(0, this.trauma - dt * 2.6);
      const shake = this.trauma * this.trauma;
      this.camera.position.set(
        this.baseCamPos.x + swayX + (Math.random() - 0.5) * 0.42 * shake,
        this.baseCamPos.y + (Math.random() - 0.5) * 0.36 * shake,
        this.baseCamPos.z + (Math.random() - 0.5) * 0.25 * shake,
      );
      this.camera.lookAt(
        this.baseCamLook.x + (Math.random() - 0.5) * 0.14 * shake,
        this.baseCamLook.y + (Math.random() - 0.5) * 0.14 * shake,
        this.baseCamLook.z,
      );
    } else {
      this.trauma = 0;
      this.camera.position.set(
        this.baseCamPos.x + swayX,
        this.baseCamPos.y,
        this.baseCamPos.z,
      );
      this.camera.lookAt(this.baseCamLook);
    }

    this.worldEnv.update(dt);
    this.keyboard.update(dt, this.camera);
    if (this.particlesEnabled) {
      this.particles.update(dt);
    }
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);

    this.worldEnv.dispose();
    this.keyboard.dispose();
    this.particles.dispose();

    for (const cached of this.letterCache.values()) {
      cached.geometry.dispose();
      for (const s of cached.shards) s.geometry.dispose();
    }
    this.letterCache.clear();

    for (const item of this.activeLetters) {
      item.material.dispose();
    }
    this.floorMaterial.dispose();
    this.shadowDiscMat.map?.dispose();
    this.shadowDiscMat.dispose();
    this.shadowDiscGeo.dispose();

    for (const t of this.envMaps.values()) t.dispose();
    this.pmrem.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
