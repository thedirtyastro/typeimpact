import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { WORLD_THEMES, WorldTheme } from '../three/worldThemes';

interface DioramaEntry {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  baseCamPos: THREE.Vector3;
  lookAt: THREE.Vector3;
  animate: (t: number, active: boolean) => void;
}

interface CanvasListener {
  canvas: HTMLCanvasElement;
  theme: WorldTheme;
  active: boolean;
}

function createMiniGearGeo(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const teeth = 8;
  const outer = 0.65;
  const inner = 0.52;
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.25;
    const a2 = a0 + step * 0.65;
    const a3 = a0 + step * 0.85;
    if (i === 0) shape.moveTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    else shape.lineTo(Math.cos(a0) * inner, Math.sin(a0) * inner);
    shape.lineTo(Math.cos(a1) * outer, Math.sin(a1) * outer);
    shape.lineTo(Math.cos(a2) * outer, Math.sin(a2) * outer);
    shape.lineTo(Math.cos(a3) * inner, Math.sin(a3) * inner);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.2, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
  g.center();
  return g;
}

class DioramaRendererHub {
  private renderer: THREE.WebGLRenderer | null = null;
  private isSoftwareGl = false;
  private dioramas = new Map<WorldTheme, DioramaEntry>();
  private listeners = new Set<CanvasListener>();
  private timerId = 0;
  private running = false;
  private startMs = performance.now();

  private ensureInit() {
    if (this.renderer) return;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'default',
    });
    this.renderer.setSize(256, 160, false);
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.dioramas.set('clean', this.buildCleanDiorama());
    this.dioramas.set('volcano', this.buildVolcanoDiorama());
    this.dioramas.set('forest', this.buildForestDiorama());
    this.dioramas.set('moon', this.buildMoonDiorama());
    this.dioramas.set('factory', this.buildFactoryDiorama());
  }

  private setupBaseScene(
    theme: WorldTheme,
    hemiSky: number,
    hemiGround: number,
    keyColor: number,
  ): THREE.Scene {
    const meta = WORLD_THEMES[theme];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(meta.skyColors[0]);
    scene.fog = new THREE.FogExp2(meta.skyColors[0], 0.045);

    scene.add(new THREE.HemisphereLight(hemiSky, hemiGround, 1.35));
    const key = new THREE.DirectionalLight(keyColor, 2.35);
    key.position.set(4, 7, 5);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0xffb478, 1.1);
    rim.position.set(-4, 4, -5);
    scene.add(rim);

    const floorGeo = new THREE.PlaneGeometry(24, 24);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: meta.floorColors[0],
      roughness: 0.72,
      metalness: theme === 'factory' ? 0.35 : 0.12,
    });
    scene.add(new THREE.Mesh(floorGeo, floorMat));
    return scene;
  }

  private buildCleanDiorama(): DioramaEntry {
    const scene = this.setupBaseScene('clean', 0xfff8ee, 0x7c706a, 0xfff6e8);
    const archMat = new THREE.MeshStandardMaterial({
      color: 0xff6b22,
      emissive: 0xff4c08,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.075, 10, 48, Math.PI),
      archMat,
    );
    arch.position.set(0, 0.1, -1.1);
    scene.add(arch);

    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x202128,
      roughness: 0.35,
      metalness: 0.45,
    });
    const keycap = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 1.15), plinthMat);
    keycap.position.set(0, 0.65, 0);
    scene.add(keycap);

    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xff5a14,
      emissive: 0xff4500,
      emissiveIntensity: 1.2,
    });
    const capTop = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.14, 0.84), accentMat);
    capTop.position.set(0, 1.0, 0);
    scene.add(capTop);

    const rockGeo = new THREE.DodecahedronGeometry(0.42, 0);
    const rocks: THREE.Mesh[] = [];
    for (const [rx, ry, rz] of [
      [-1.8, 0.4, -0.5],
      [1.85, 0.45, -0.4],
      [-1.35, 1.45, -0.8],
      [1.4, 1.5, -0.9],
    ]) {
      const m = new THREE.Mesh(rockGeo, plinthMat);
      m.position.set(rx, ry, rz);
      rocks.push(m);
      scene.add(m);
    }

    const camera = new THREE.PerspectiveCamera(40, 256 / 160, 0.1, 40);
    const baseCamPos = new THREE.Vector3(0, 1.9, 5.1);
    const lookAt = new THREE.Vector3(0, 0.75, -0.2);

    return {
      scene,
      camera,
      baseCamPos,
      lookAt,
      animate: (t, active) => {
        keycap.rotation.y = t * 0.55;
        capTop.rotation.y = t * 0.55;
        archMat.emissiveIntensity = (active ? 1.8 : 1.2) + Math.sin(t * 2.5) * 0.25;
        rocks.forEach((r, idx) => {
          r.rotation.y = t * 0.4 + idx;
          if (idx >= 2) r.position.y = 1.45 + Math.sin(t * 1.8 + idx) * 0.12;
        });
      },
    };
  }

  private buildVolcanoDiorama(): DioramaEntry {
    const scene = this.setupBaseScene('volcano', 0xff9a66, 0x3b1f1b, 0xffd0a8);
    const magmaGlow = new THREE.PointLight(0xff4c10, 6.5, 9);
    magmaGlow.position.set(0, 2.8, 0.2);
    scene.add(magmaGlow);

    const coneMat = new THREE.MeshStandardMaterial({
      color: 0x3c2c2a,
      roughness: 0.78,
      metalness: 0.14,
      flatShading: true,
    });
    const lavaMat = new THREE.MeshStandardMaterial({
      color: 0xff6218,
      emissive: 0xff3c00,
      emissiveIntensity: 2.0,
      roughness: 0.25,
    });

    const peak = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 2.55, 2.35, 11), coneMat);
    peak.position.set(0, 1.12, -1.2);
    scene.add(peak);

    const crater = new THREE.Mesh(new THREE.CircleGeometry(0.6, 12), lavaMat);
    crater.rotation.x = -Math.PI / 2;
    crater.position.set(0, 2.31, -1.2);
    scene.add(crater);

    const riverGeo = new THREE.PlaneGeometry(0.5, 3.8);
    riverGeo.rotateX(-Math.PI / 2);
    const river = new THREE.Mesh(riverGeo, lavaMat);
    river.position.set(0, 0.02, 0.8);
    scene.add(river);

    const emberGeo = new THREE.BoxGeometry(0.12, 0.12, 0.12);
    const embers: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(emberGeo, lavaMat);
      embers.push(m);
      scene.add(m);
    }

    const camera = new THREE.PerspectiveCamera(40, 256 / 160, 0.1, 40);
    const baseCamPos = new THREE.Vector3(0, 2.2, 5.2);
    const lookAt = new THREE.Vector3(0, 1.05, -0.7);

    return {
      scene,
      camera,
      baseCamPos,
      lookAt,
      animate: (t, active) => {
        lavaMat.emissiveIntensity = (active ? 2.1 : 1.55) + Math.sin(t * 3.4) * 0.4;
        embers.forEach((e, i) => {
          const cycle = (t * 0.9 + i * 0.25) % 1.4;
          e.position.set(
            Math.sin(i * 2.1) * 0.55 * cycle,
            2.3 + cycle * 1.4 - cycle * cycle * 0.8,
            -1.2 + Math.cos(i * 1.7) * 0.45 * cycle,
          );
          e.scale.setScalar(Math.max(0.05, 1 - cycle * 0.65));
        });
      },
    };
  }

  private buildForestDiorama(): DioramaEntry {
    const scene = this.setupBaseScene('forest', 0xd8ebd2, 0x3b4f34, 0xfff3d4);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4c3727, roughness: 0.95 });
    const leafMatA = new THREE.MeshStandardMaterial({
      color: 0x2a522e,
      roughness: 0.82,
      flatShading: true,
    });
    const leafMatB = new THREE.MeshStandardMaterial({
      color: 0x3c6b3b,
      roughness: 0.8,
      flatShading: true,
    });

    const crowns: THREE.Group[] = [];
    for (const [tx, tz, sc, idx] of [
      [-1.7, -0.6, 0.9, 0],
      [-0.75, -1.6, 1.15, 1],
      [0.45, -1.9, 1.25, 2],
      [1.65, -0.8, 0.95, 3],
      [0.0, -0.2, 0.78, 4],
    ]) {
      const tree = new THREE.Group();
      tree.position.set(tx, 0, tz);
      tree.scale.setScalar(sc);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.9, 6), trunkMat);
      trunk.position.y = 0.45;
      tree.add(trunk);

      const crown = new THREE.Group();
      const mat = idx % 2 === 0 ? leafMatA : leafMatB;
      const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.25, 7), mat);
      c1.position.y = 1.15;
      const c2 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.05, 7), mat);
      c2.position.y = 1.75;
      crown.add(c1, c2);
      tree.add(crown);
      crowns.push(crown);
      scene.add(tree);
    }

    const fireflyMat = new THREE.MeshBasicMaterial({ color: 0xffe878 });
    const fireflies: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), fireflyMat);
      fireflies.push(f);
      scene.add(f);
    }

    const camera = new THREE.PerspectiveCamera(40, 256 / 160, 0.1, 40);
    const baseCamPos = new THREE.Vector3(0, 1.85, 4.9);
    const lookAt = new THREE.Vector3(0, 1.05, -0.9);

    return {
      scene,
      camera,
      baseCamPos,
      lookAt,
      animate: (t) => {
        crowns.forEach((c, idx) => {
          c.rotation.z = Math.sin(t * 1.6 + idx) * 0.045;
        });
        fireflies.forEach((f, idx) => {
          f.position.set(
            Math.sin(t * 0.9 + idx * 1.4) * 1.6,
            0.75 + Math.cos(t * 1.4 + idx) * 0.4,
            -0.5 + Math.sin(t * 0.7 + idx * 2) * 0.8,
          );
        });
      },
    };
  }

  private buildMoonDiorama(): DioramaEntry {
    const scene = this.setupBaseScene('moon', 0x3b4466, 0x161822, 0xe8efff);
    const regMat = new THREE.MeshStandardMaterial({
      color: 0x626778,
      roughness: 0.92,
      flatShading: true,
    });

    const moonOrb = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 18, 16),
      new THREE.MeshStandardMaterial({
        color: 0xeaf0ff,
        emissive: 0x8998bd,
        emissiveIntensity: 0.42,
        roughness: 0.85,
      }),
    );
    moonOrb.position.set(0.95, 2.25, -4.4);
    scene.add(moonOrb);

    const crater = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.16, 7, 18), regMat);
    crater.rotation.x = Math.PI / 2;
    crater.position.set(-0.6, 0.04, 0.1);
    scene.add(crater);

    for (const [rx, rz, h] of [
      [-1.9, -2.0, 1.55],
      [1.85, -2.2, 1.35],
    ]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(1.2, h, 6), regMat);
      m.position.set(rx, h / 2, rz);
      scene.add(m);
    }

    const beaconMat = new THREE.MeshStandardMaterial({
      color: 0xff6218,
      emissive: 0xff4500,
      emissiveIntensity: 1.8,
    });
    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.09, 1.3, 6),
      new THREE.MeshStandardMaterial({ color: 0xb8c0d4, metalness: 0.75, roughness: 0.3 }),
    );
    antenna.position.set(-1.35, 0.65, -0.5);
    scene.add(antenna);

    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), beaconMat);
    beacon.position.set(-1.35, 1.34, -0.5);
    scene.add(beacon);

    const camera = new THREE.PerspectiveCamera(40, 256 / 160, 0.1, 40);
    const baseCamPos = new THREE.Vector3(0, 1.75, 4.9);
    const lookAt = new THREE.Vector3(0, 1.0, -1.2);

    return {
      scene,
      camera,
      baseCamPos,
      lookAt,
      animate: (t) => {
        moonOrb.rotation.y = t * 0.2;
        beaconMat.emissiveIntensity = Math.sin(t * 4.5) > 0 ? 2.2 : 0.2;
      },
    };
  }

  private buildFactoryDiorama(): DioramaEntry {
    const scene = this.setupBaseScene('factory', 0xebba8e, 0x3d2e2d, 0xffe2c0);
    const furnaceLight = new THREE.PointLight(0xff5a14, 5.5, 9);
    furnaceLight.position.set(0, 1.5, 1.2);
    scene.add(furnaceLight);

    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x525664,
      roughness: 0.38,
      metalness: 0.72,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xff6b20,
      emissive: 0xff4800,
      emissiveIntensity: 1.8,
    });

    const hall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.55, 1.5), steelMat);
    hall.position.set(-0.2, 0.78, -1.2);
    scene.add(hall);

    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.24), glowMat);
    win.position.set(-0.2, 0.9, -0.44);
    scene.add(win);

    for (const sx of [-1.0, -0.2, 0.6]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.5, 8), steelMat);
      stack.position.set(sx, 1.25, -1.5);
      scene.add(stack);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 8), glowMat);
      collar.position.set(sx, 2.32, -1.5);
      scene.add(collar);
    }

    const gear = new THREE.Mesh(createMiniGearGeo(), steelMat);
    gear.position.set(1.5, 0.95, -0.5);
    scene.add(gear);

    const camera = new THREE.PerspectiveCamera(40, 256 / 160, 0.1, 40);
    const baseCamPos = new THREE.Vector3(0, 1.85, 5.0);
    const lookAt = new THREE.Vector3(0, 0.95, -0.8);

    return {
      scene,
      camera,
      baseCamPos,
      lookAt,
      animate: (t, active) => {
        gear.rotation.z = t * (active ? 1.4 : 0.7);
        glowMat.emissiveIntensity = (active ? 1.9 : 1.4) + Math.sin(t * 2.8) * 0.3;
      },
    };
  }

  public register(listener: CanvasListener) {
    this.ensureInit();
    this.listeners.add(listener);
    this.renderSingle(listener, (performance.now() - this.startMs) / 1000);
    if (!this.running) {
      this.running = true;
      this.scheduleNext();
    }
  }

  public unregister(listener: CanvasListener) {
    this.listeners.delete(listener);
    if (this.listeners.size === 0 && this.running) {
      this.running = false;
      window.clearTimeout(this.timerId);
      cancelAnimationFrame(this.timerId);
    }
  }

  private renderSingle(listener: CanvasListener, t: number) {
    if (!this.renderer) return;
    const entry = this.dioramas.get(listener.theme);
    if (!entry) return;

    entry.animate(t, listener.active);

    const orbitX = Math.sin(t * 0.75 + listener.theme.length) * 0.35;
    const zoomScale = listener.active ? 0.88 : 1.0;
    entry.camera.position.set(
      entry.baseCamPos.x + orbitX,
      entry.baseCamPos.y,
      entry.baseCamPos.z * zoomScale,
    );
    entry.camera.lookAt(entry.lookAt);

    this.renderer.render(entry.scene, entry.camera);
    const ctx = listener.canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(
        this.renderer.domElement,
        0,
        0,
        listener.canvas.width,
        listener.canvas.height,
      );
    }
  }

  private tick = () => {
    if (!this.running || this.listeners.size === 0) {
      this.running = false;
      return;
    }
    const t = (performance.now() - this.startMs) / 1000;
    for (const listener of this.listeners) {
      this.renderSingle(listener, t);
    }
    this.scheduleNext();
  };

  private scheduleNext() {
    if (this.isSoftwareGl) {
      this.timerId = window.setTimeout(this.tick, 180);
    } else {
      this.timerId = window.requestAnimationFrame(this.tick);
    }
  }
}

const dioramaHub = new DioramaRendererHub();

export function ThemePreviewCanvas({
  theme,
  active,
}: {
  theme: WorldTheme;
  active: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const listenerRef = useRef<CanvasListener | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const listener: CanvasListener = { canvas, theme, active };
    listenerRef.current = listener;
    dioramaHub.register(listener);
    return () => {
      dioramaHub.unregister(listener);
      listenerRef.current = null;
    };
  }, [theme]);

  useEffect(() => {
    if (listenerRef.current) {
      listenerRef.current.active = active;
    }
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      width={256}
      height={160}
      data-testid={`theme-canvas-${theme}`}
      className={`w-full h-full block transition-transform duration-300 ${
        active ? 'scale-[1.06]' : 'group-hover:scale-[1.03]'
      }`}
    />
  );
}
