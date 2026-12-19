import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { WorldTheme } from '../worldThemes';
import {
  CHASSIS_D,
  CHASSIS_W,
  KEY_UNIT,
  KeySpec,
  PLATE_D,
  ROW_TOTAL_W,
  isAlphaNumeric,
  isModifier,
} from './keyboardLayout';
import {
  brushedAluminium,
  hazardStripes,
  magmaRock,
  mossTexture,
  mossyStone,
  pbtGrain,
  regolith,
  scratchedSteel,
  softSprite,
  titaniumPanels,
  weatheredWood,
} from './keyboardTextures';
import {
  CapBuild,
  DamageKind,
  FxKit,
  KeyboardSkinDef,
  SkinRuntime,
  SwitchMaterials,
  chamferRectShape,
  emissive,
  gearGeometry,
  jaggedRectShape,
  keycapGeometry,
  mesh,
  offsetClone,
  phys,
  rand,
  rimFrameGeometry,
  roughenGeometry,
  roundedRectShape,
  seeded,
  solidSlabGeometry,
  std,
} from './skinCommon';

const HOLE_W = ROW_TOTAL_W + 0.14;
const HOLE_D = PLATE_D;

function legendSize(spec: KeySpec, topFactor = 0.72) {
  const isSpace = spec.id === 'SPACE';
  return {
    w: spec.keyW * (isSpace ? 0.86 : topFactor),
    d: spec.keyD * 0.72,
  };
}

function capCache() {
  const m = new Map<string, THREE.BufferGeometry>();
  return (key: string, build: () => THREE.BufferGeometry) => {
    let g = m.get(key);
    if (!g) {
      g = build();
      m.set(key, g);
    }
    return g;
  };
}

/* ================================================================== */
/* STUDIO — premium brushed-aluminium board, orange RGB                */
/* ================================================================== */
function studioSkin(aniso: number): KeyboardSkinDef {
  const pbt = pbtGrain(aniso);
  const alu = brushedAluminium(aniso);
  const getGeo = capCache();
  const ACCENT_KEYS = new Set(['GRAVE', 'ENTER']);
  const capShape = { height: 0.155, radius: 0.055, taperX: 0.82, taperZ: 0.82, dish: -0.014, bevel: 0.022, bevelSegments: 3 };

  const whiteCap = std({ color: 0xeeece6, roughness: 0.5, metalness: 0, bumpMap: pbt.bumpMap, bumpScale: 0.006, roughnessMap: pbt.roughnessMap });
  const greyCap = std({ color: 0x4d5057, roughness: 0.46, metalness: 0.05, bumpMap: pbt.bumpMap, bumpScale: 0.006, roughnessMap: pbt.roughnessMap });
  const orangeCap = std({ color: 0xff4208, roughness: 0.42, metalness: 0.02, bumpMap: pbt.bumpMap, bumpScale: 0.006 });

  return {
    id: 'clean',
    palette: {
      accent: 0xff5a14,
      accentHot: 0xffb070,
      ledIdle: 0xff5a14,
      ledIdleIntensity: 0.6,
      underglow: 0xff6a1a,
      underglowIntensity: 0.06,
      lightColor: 0xff7a2a,
      lightIntensity: 5,
      fillIntensity: 0.5,
    },
    legendFont: '800 {size}px "Plus Jakarta Sans", Arial, sans-serif',
    missing: new Set(),
    cracked: new Set(),
    plateMaterial: () => std({ color: 0x1c1e23, roughness: 0.35, metalness: 0.75, bumpMap: alu.bumpMap, bumpScale: 0.003 }),
    plateGlowMaterial: () => new THREE.MeshBasicMaterial({ color: 0xff5a14, toneMapped: false, transparent: true, opacity: 0.9 }),
    switchMaterials: () => ({
      housing: std({ color: 0x2a2c33, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0.85 }),
      stem: std({ color: 0xff5a18, emissive: 0xff3c00, emissiveIntensity: 0.35, roughness: 0.3 }),
      metal: std({ color: 0xc8ccd4, roughness: 0.25, metalness: 0.95 }),
      pad: std({ color: 0xd9873b, roughness: 0.28, metalness: 0.85 }),
    }),
    buildCap(spec) {
      const isSpace = spec.id === 'SPACE';
      const geometry = getGeo(`${spec.keyW.toFixed(3)}${isSpace}`, () =>
        keycapGeometry(spec.keyW, spec.keyD, isSpace, capShape),
      );
      const accent = ACCENT_KEYS.has(spec.id);
      const mod = !accent && isModifier(spec.id);
      const base = accent ? orangeCap : mod ? greyCap : whiteCap;
      const ls = legendSize(spec);
      return {
        geometry,
        material: base.clone(),
        capY: 0.055,
        legendY: 0.055 + capShape.height + capShape.bevel - 0.006,
        legendW: ls.w,
        legendD: ls.d,
        legendColor: accent || mod ? 0xf6f6f6 : 0x2b2b31,
        legendLit: 0xffffff,
        restRotX: 0,
        restRotZ: 0,
        litMix: accent ? 0.1 : mod ? 0.6 : 0.8,
        litEmissive: 0xff4a0a,
        baseEmissive: 0x000000,
        baseEmissiveIntensity: 0,
      };
    },
    decorateBrokenSwitch() {},
    buildFrame(group, fx) {
      const aluMat = phys({
        color: 0xc7cbd1,
        metalness: 1,
        roughness: 0.3,
        bumpMap: alu.bumpMap,
        bumpScale: 0.004,
        roughnessMap: alu.roughnessMap,
        clearcoat: 0.35,
        clearcoatRoughness: 0.25,
        anisotropy: 0.6,
        envMapIntensity: 1.25,
      });
      const frameGeo = rimFrameGeometry(roundedRectShape(CHASSIS_W + 0.08, CHASSIS_D + 0.08, 0.26), HOLE_W, HOLE_D, 0.38, 0.075, 0.045, 5);
      mesh(frameGeo, aluMat, group);
      // darker base tray & rubber feet line
      const base = std({ color: 0x15161a, roughness: 0.8, metalness: 0.2 });
      mesh(solidSlabGeometry(roundedRectShape(CHASSIS_W - 0.1, CHASSIS_D - 0.12, 0.22), 0.06, -0.3, 0.01), base, group);

      // orange RGB light strips: front face + both sides + inner lip
      const stripMat = emissive(0xff5a14, 2.2);
      const front = mesh(new THREE.BoxGeometry(CHASSIS_W * 0.82, 0.022, 0.02), stripMat, group, [0, -0.17, CHASSIS_D / 2 + 0.045], undefined, undefined, false);
      const sideGeo = new THREE.BoxGeometry(0.02, 0.022, CHASSIS_D * 0.72);
      mesh(sideGeo, stripMat, group, [-CHASSIS_W / 2 - 0.045, -0.17, 0], undefined, undefined, false);
      mesh(sideGeo, stripMat, group, [CHASSIS_W / 2 + 0.045, -0.17, 0], undefined, undefined, false);
      void front;

      // engraved badge on the front-right
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 48;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#18191d';
      ctx.fillRect(0, 0, 256, 48);
      ctx.fillStyle = '#ff6a1f';
      ctx.font = '900 26px "Archivo Black", Arial';
      ctx.textBaseline = 'middle';
      ctx.fillText('GRAVITY', 16, 25);
      ctx.fillStyle = '#9aa0a8';
      ctx.font = '700 14px "Plus Jakarta Sans", Arial';
      ctx.fillText('STUDIO 65', 168, 25);
      const badgeTex = new THREE.CanvasTexture(c);
      badgeTex.colorSpace = THREE.SRGBColorSpace;
      const badge = mesh(
        new THREE.PlaneGeometry(0.9, 0.17),
        std({ map: badgeTex, roughness: 0.35, metalness: 0.4 }),
        group,
        [CHASSIS_W / 2 - 0.9, -0.075, CHASSIS_D / 2 + 0.05],
        undefined,
        undefined,
        false,
      );
      void badge;

      // rotary knob (top-right rim)
      const knobMat = phys({ color: 0xd2d5da, metalness: 1, roughness: 0.22, clearcoat: 0.6 });
      mesh(new THREE.CylinderGeometry(0.11, 0.115, 0.09, 40), knobMat, group, [CHASSIS_W / 2 - 0.02, 0.13, -CHASSIS_D / 2 + 0.03]);
      mesh(new THREE.TorusGeometry(0.11, 0.008, 6, 40), stripMat, group, [CHASSIS_W / 2 - 0.02, 0.09, -CHASSIS_D / 2 + 0.03], [Math.PI / 2, 0, 0], undefined, false);

      const sparks = fx.sparks(48);
      const dots = fx.dots(24);
      return {
        update(dt, t, glow) {
          stripMat.emissiveIntensity = 1.8 + Math.sin(t * 2.2) * 0.35 + glow * 2.2;
        },
        onPress(x, y, z, correct) {
          const col = correct ? [0xff6a1f, 0xffa24a, 0xffffff] : [0xff2020, 0xff5050];
          fx.rings.spawn(x, 0.03, z, correct ? 0xff6a1f : 0xff2020, 0.55, 0.4);
          const n = correct ? 10 : 5;
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = rand(0.6, 1.6);
            sparks.spawn({
              x, y, z,
              vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: rand(1.4, 2.8),
              gravity: -7, drag: 1.2, life: rand(0.28, 0.5), size: rand(0.012, 0.02),
              color: col[i % col.length],
            });
          }
          for (let i = 0; i < 3; i++)
            dots.spawn({ x, y: y + 0.02, z, vy: rand(0.4, 0.9), vx: rand(-0.2, 0.2), vz: rand(-0.2, 0.2), life: 0.5, size: 0.025, fade: 'bell', color: 0xffb070 });
        },
      };
    },
  };
}

/* ================================================================== */
/* VOLCANO — charred, cracked, molten underneath                       */
/* ================================================================== */
function lavaPlateMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uBoost: { value: 0 } },
    toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uBoost; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),u.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),u.x), u.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.03; a*=.5; } return v; }
      void main(){
        vec2 uv = vUv * vec2(14.0, 4.5);
        float t = uTime * (0.25 + uBoost * 0.6);
        float a = fbm(uv + vec2(t*0.6, -t*0.3));
        float b = fbm(uv * 1.7 + vec2(a*2.0, t*0.4));
        float heat = clamp(b * 1.3 + uBoost * 0.18 - 0.14, 0.0, 1.0);
        vec3 crust = vec3(0.12, 0.025, 0.01);
        vec3 magma = vec3(1.0, 0.25, 0.02);
        vec3 hot = vec3(1.0, 0.82, 0.3);
        vec3 col = mix(crust, magma, smoothstep(0.3, 0.6, heat));
        col = mix(col, hot, smoothstep(0.68, 0.95, heat));
        gl_FragColor = vec4(col * (1.25 + uBoost * 0.45), 1.0);
      }
    `,
  });
}

function volcanoSkin(aniso: number): KeyboardSkinDef {
  const getGeo = capCache();
  const rocks = [magmaRock(aniso, 0), magmaRock(aniso, 1), magmaRock(aniso, 2)];
  const lava = lavaPlateMaterial();
  const capShape = { height: 0.16, radius: 0.03, taperX: 0.88, taperZ: 0.86, dish: -0.006, bevel: 0.022, bevelSegments: 1 };
  const CRACKED = new Set(['TAB', 'RSHIFT', 'CTRL_R', 'Q', 'J', '5', 'M', 'ALT_L']);

  return {
    id: 'volcano',
    palette: {
      accent: 0xff4a12,
      accentHot: 0xffd060,
      ledIdle: 0xff3a00,
      ledIdleIntensity: 1.2,
      underglow: 0xff3a08,
      underglowIntensity: 1,
      lightColor: 0xff4c14,
      lightIntensity: 7,
      fillIntensity: 3.2,
    },
    legendFont: '400 {size}px "Archivo Black", Impact, sans-serif',
    missing: new Set(['EQUAL', 'FN', 'LBRACKET']),
    cracked: CRACKED,
    plateMaterial: () => std({ color: 0x0c0909, roughness: 0.9, metalness: 0.2 }),
    plateGlowMaterial: () => lava,
    switchMaterials: () => ({
      housing: std({ color: 0x1a1110, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.92 }),
      stem: std({ color: 0xff5a10, emissive: 0xff3300, emissiveIntensity: 1.6, roughness: 0.4, toneMapped: false }),
      metal: std({ color: 0x5a4038, roughness: 0.55, metalness: 0.8 }),
      pad: std({ color: 0xffa040, emissive: 0xff6a00, emissiveIntensity: 1.2, toneMapped: false }),
    }),
    buildCap(spec, damage, index) {
      const isSpace = spec.id === 'SPACE';
      const cracked = damage === 'cracked';
      const variant = index % 4;
      const geometry = getGeo(`${spec.keyW.toFixed(3)}${isSpace}${variant}${cracked}`, () =>
        keycapGeometry(spec.keyW, spec.keyD, isSpace, {
          ...capShape,
          height: cracked ? 0.13 : capShape.height,
          noiseAmp: cracked ? 0.03 : 0.016,
          noiseSeed: 17 + variant * 31 + (cracked ? 7 : 0) + Math.round(spec.keyW * 10),
        }),
      );
      const tset = rocks[index % 3];
      const r = seeded(index * 13 + 5);
      const material = std({
        color: 0x231b19,
        roughness: 0.93,
        metalness: 0.12,
        map: offsetClone(tset.map, 0.9),
        bumpMap: offsetClone(tset.bumpMap, 0.9),
        bumpScale: 0.03,
        emissiveMap: offsetClone(tset.emissiveMap, cracked ? 1.4 : 0.9),
        emissive: 0xff3a08,
        emissiveIntensity: cracked ? 1.6 : 0.32,
        flatShading: true,
      });
      const ls = legendSize(spec, 0.7);
      const h = cracked ? 0.13 : capShape.height;
      return {
        geometry,
        material,
        capY: cracked ? 0.04 : 0.055,
        legendY: (cracked ? 0.04 : 0.055) + h + capShape.bevel - 0.003,
        legendW: ls.w,
        legendD: ls.d,
        legendColor: 0xff7a2a,
        legendLit: 0xfff0b0,
        restRotX: (r() - 0.5) * (cracked ? 0.16 : 0.06),
        restRotZ: (r() - 0.5) * (cracked ? 0.18 : 0.07),
        litMix: 0.25,
        litEmissive: 0xff5a10,
        baseEmissive: 0xff3a08,
        baseEmissiveIntensity: cracked ? 1.6 : 0.32,
        crackSeed: cracked ? index + 1 : undefined,
      };
    },
    decorateBrokenSwitch(group, _spec, mats) {
      // molten pool glowing around the bare switch + charred cap shards
      const pool = mesh(new THREE.CircleGeometry(0.24, 18), emissive(0xff4a0a, 2.4), group, [0, 0.012, 0], [-Math.PI / 2, 0, 0], undefined, false);
      void pool;
      const shardMat = std({ color: 0x1a1312, roughness: 0.9, flatShading: true });
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.4;
        mesh(new THREE.TetrahedronGeometry(0.06, 0), shardMat, group, [Math.cos(a) * 0.2, 0.03, Math.sin(a) * 0.18], [a, a * 0.7, a * 1.3], [1.4, 0.5, 1]);
      }
      mesh(new THREE.SphereGeometry(0.03, 8, 6), mats.pad, group, [0.08, 0.16, 0.05], undefined, [1, 1.8, 1], false);
    },
    buildFrame(group, fx) {
      const veins = magmaRock(aniso, 1);
      const frameMat = std({
        color: 0x2b211d,
        roughness: 0.78,
        metalness: 0.45,
        map: offsetClone(veins.map, 0.7),
        bumpMap: offsetClone(veins.bumpMap, 0.7),
        bumpScale: 0.05,
        emissiveMap: offsetClone(veins.emissiveMap, 0.7),
        emissive: 0xff4a10,
        emissiveIntensity: 0.6,
        flatShading: true,
        envMapIntensity: 0.8,
      });
      const frameGeo = rimFrameGeometry(jaggedRectShape(CHASSIS_W + 0.14, CHASSIS_D + 0.14, 0.12, 9), HOLE_W, HOLE_D, 0.4, 0.085, 0.03, 1);
      roughenGeometry(frameGeo, 0.035, 4, 1.4);
      mesh(frameGeo, frameMat, group);

      // scorched heat-tint seam below rim (glowing hot metal edge)
      const seamMat = emissive(0xff3a00, 1.6);
      mesh(new THREE.BoxGeometry(CHASSIS_W * 0.9, 0.018, 0.02), seamMat, group, [0, -0.22, CHASSIS_D / 2 + 0.09], undefined, undefined, false);

      // charred boulders clustered on the corners, some with live cracks
      const rockMats = [0, 1, 2].map((i) =>
        std({
          color: 0x2a201d,
          roughness: 0.92,
          flatShading: true,
          map: offsetClone(rocks[i].map, 1),
          emissiveMap: offsetClone(rocks[i].emissiveMap, 1),
          emissive: 0xff4010,
          emissiveIntensity: i === 0 ? 1.4 : 0.6,
          bumpMap: offsetClone(rocks[i].bumpMap, 1),
          bumpScale: 0.04,
        }),
      );
      const r = seeded(99);
      const clusters: Array<[number, number, number]> = [
        [-CHASSIS_W / 2 - 0.05, -CHASSIS_D / 2 - 0.05, 6],
        [CHASSIS_W / 2 + 0.05, -CHASSIS_D / 2 - 0.02, 5],
        [-CHASSIS_W / 2 + 0.3, CHASSIS_D / 2 + 0.08, 3],
        [CHASSIS_W / 2 - 0.1, CHASSIS_D / 2 + 0.12, 3],
      ];
      for (const [cx, cz, n] of clusters) {
        for (let k = 0; k < n; k++) {
          const s = 0.08 + r() * 0.22;
          const g = roughenGeometry(new THREE.DodecahedronGeometry(1, 0), 0.25, Math.floor(r() * 1000));
          mesh(g, rockMats[k % 3], group, [cx + (r() - 0.5) * 0.6, -0.08 + s * 0.5 + r() * 0.08, cz + (r() - 0.5) * 0.35], [r() * 3, r() * 3, r() * 3], [s, s * (0.7 + r() * 0.4), s]);
        }
      }

      // molten drips oozing over the front edge
      const dripMat = emissive(0xff5a10, 2.6);
      const drips: THREE.Mesh[] = [];
      for (let k = 0; k < 6; k++) {
        const x = -CHASSIS_W / 2 + 0.8 + k * 1.55 + (r() - 0.5) * 0.4;
        const d = mesh(new THREE.CapsuleGeometry(0.028, 0.12, 4, 8), dripMat, group, [x, -0.02, CHASSIS_D / 2 + 0.1], undefined, [1, 0.6 + r(), 1], false);
        drips.push(d);
      }

      const embers = fx.dots(120);
      const blobs = fx.dots(40);
      const smoke = fx.sprites(24, false);
      (smoke.mesh.material as THREE.MeshBasicMaterial).color.setHex(0x2a2220);
      let idle = 0;
      return {
        update(dt, t, glow) {
          lava.uniforms.uTime.value = t;
          lava.uniforms.uBoost.value = Math.max(glow, lava.uniforms.uBoost.value - dt * 1.5);
          frameMat.emissiveIntensity = 0.55 + Math.sin(t * 1.7) * 0.18 + glow * 0.9;
          for (const m of rockMats) m.emissiveIntensity = (m === rockMats[0] ? 1.2 : 0.5) + Math.sin(t * 2.3) * 0.2 + glow;
          drips.forEach((d, i) => {
            d.scale.y = 0.8 + Math.sin(t * 0.8 + i * 1.7) * 0.35;
          });
          idle -= dt;
          if (fx.enabled && idle <= 0) {
            idle = 0.09;
            embers.spawn({
              x: rand(-ROW_TOTAL_W / 2, ROW_TOTAL_W / 2), y: 0.1, z: rand(-1.4, 1.4),
              vy: rand(0.3, 0.8), vx: rand(-0.1, 0.1), vz: rand(-0.1, 0.1),
              gravity: 0.25, drag: 0.4, flutter: 0.15, life: rand(1.2, 2.2), size: rand(0.012, 0.024),
              fade: 'bell', color: Math.random() > 0.5 ? 0xff5a10 : 0xffa030,
            });
          }
        },
        onPress(x, y, z, correct, wordClear) {
          lava.uniforms.uBoost.value = Math.min(1, lava.uniforms.uBoost.value + (wordClear ? 0.7 : 0.35));
          fx.rings.spawn(x, 0.03, z, correct ? 0xff4a10 : 0xff1010, 0.7, 0.5);
          const n = correct ? 16 : 8;
          const cols = correct ? [0xff3a00, 0xff7a20, 0xffc040] : [0xff1a10, 0xff4a20];
          for (let i = 0; i < n; i++) {
            embers.spawn({
              x: x + rand(-0.12, 0.12), y, z: z + rand(-0.12, 0.12),
              vx: rand(-0.6, 0.6), vz: rand(-0.6, 0.6), vy: rand(1.2, 2.8),
              gravity: -0.6, drag: 1.6, flutter: 0.3, life: rand(0.7, 1.3), size: rand(0.015, 0.032),
              fade: 'bell', color: cols[i % cols.length],
            });
          }
          for (let i = 0; i < (correct ? 6 : 3); i++) {
            blobs.spawn({
              x, y, z,
              vx: rand(-1, 1), vz: rand(-1, 1), vy: rand(1.5, 2.6),
              gravity: -9, bounce: 0.15, floorY: 0.24, life: rand(0.7, 1.1), size: rand(0.03, 0.05),
              fade: 'late', color: 0xff6a10,
            });
          }
          for (let i = 0; i < 2; i++)
            smoke.spawn({ x, y: y + 0.05, z, vy: rand(0.4, 0.7), vx: rand(-0.1, 0.1), grow: 0.35, life: 1.2, size: 0.12, fade: 'bell' });
        },
      };
    },
  };
}

/* ================================================================== */
/* FOREST — weathered wood, moss, vines, green switches                */
/* ================================================================== */
function forestSkin(aniso: number): KeyboardSkinDef {
  const getGeo = capCache();
  const stone = mossyStone(aniso);
  const capShape = { height: 0.15, radius: 0.075, taperX: 0.86, taperZ: 0.85, dish: -0.01, bevel: 0.024, bevelSegments: 3 };

  function mossyCapGeometry(spec: KeySpec, isSpace: boolean, variant: number) {
    const g = keycapGeometry(spec.keyW, spec.keyD, isSpace, { ...capShape, noiseAmp: 0.006, noiseSeed: 5 + variant });
    const pos = g.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const r = seeded(variant * 7 + 3);
    const hw = (spec.keyW * 0.94) / 2;
    const hd = (spec.keyD * 0.92) / 2;
    const mossSide = r() > 0.5 ? 1 : -1;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const edge = Math.max(Math.abs(x) / hw, Math.abs(z) / hd);
      const top = y / (capShape.height + capShape.bevel);
      // moss creeps up from the lower edges and gathers on one corner
      const corner = Math.max(0, (x * mossSide) / hw) * Math.max(0, z / hd);
      const n = Math.sin(x * 40 + variant) * Math.cos(z * 37) * 0.5 + 0.5;
      const moss = Math.min(1, Math.max(0, (1 - top) * 0.9 - 0.25 + corner * 0.9 * (edge > 0.7 ? 1 : 0.4) + n * 0.2));
      const sr = 0.05, sg = 0.055, sb = 0.05; // slate
      const mr = 0.035, mg = 0.11, mb = 0.02; // moss
      colors[i * 3] = sr + (mr - sr) * moss;
      colors[i * 3 + 1] = sg + (mg - sg) * moss;
      colors[i * 3 + 2] = sb + (mb - sb) * moss;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }

  return {
    id: 'forest',
    palette: {
      accent: 0x6cff3a,
      accentHot: 0xd8ff90,
      ledIdle: 0x52d630,
      ledIdleIntensity: 0.9,
      underglow: 0x46d824,
      underglowIntensity: 0.18,
      lightColor: 0x8aff5a,
      lightIntensity: 5,
      fillIntensity: 2,
    },
    legendFont: '800 {size}px "Barlow Condensed", "Plus Jakarta Sans", sans-serif',
    missing: new Set(['GRAVE', 'FN', 'CTRL_R']),
    cracked: new Set(['BACKSPACE', 'P']),
    plateMaterial: () => std({ color: 0x1f1a12, roughness: 0.95, metalness: 0 }),
    plateGlowMaterial: () => new THREE.MeshBasicMaterial({ color: 0x3fd21e, toneMapped: false, transparent: true, opacity: 0.8 }),
    switchMaterials: () => ({
      housing: std({ color: 0x4a3a26, roughness: 0.7, metalness: 0.05 }),
      stem: std({ color: 0x5bd43a, emissive: 0x3cb81c, emissiveIntensity: 0.6, roughness: 0.4 }),
      metal: std({ color: 0x8c8466, roughness: 0.5, metalness: 0.7 }),
      pad: std({ color: 0xb07a3a, roughness: 0.4, metalness: 0.7 }),
    }),
    buildCap(spec, damage, index) {
      const isSpace = spec.id === 'SPACE';
      const variant = index % 5;
      const geometry = getGeo(`${spec.keyW.toFixed(3)}${isSpace}${variant}`, () => mossyCapGeometry(spec, isSpace, variant));
      const r = seeded(index * 3 + 11);
      const material = std({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.92,
        metalness: 0,
        bumpMap: offsetClone(stone.bumpMap, 1.5),
        bumpScale: 0.025,
        envMapIntensity: 0.6,
      });
      const ls = legendSize(spec);
      return {
        geometry,
        material,
        capY: 0.055,
        legendY: 0.055 + capShape.height + capShape.bevel - 0.004,
        legendW: ls.w,
        legendD: ls.d,
        legendColor: 0x9de86c,
        legendLit: 0xe8ffc0,
        restRotX: (r() - 0.5) * 0.03,
        restRotZ: (r() - 0.5) * 0.035,
        litMix: 0.2,
        litEmissive: 0x4ad424,
        baseEmissive: 0x000000,
        baseEmissiveIntensity: 0,
        crackSeed: damage === 'cracked' ? index + 3 : undefined,
      };
    },
    decorateBrokenSwitch(group) {
      const moss = mossTexture(aniso);
      const mossMat = std({ color: 0x7aa84a, map: moss.map, bumpMap: moss.bumpMap, bumpScale: 0.02, roughness: 1 });
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        const g = roughenGeometry(new THREE.IcosahedronGeometry(1, 1), 0.3, k + 40);
        mesh(g, mossMat, group, [Math.cos(a) * 0.17, 0.03, Math.sin(a) * 0.15], undefined, [0.09, 0.04, 0.08]);
      }
      // a tiny sprout pushing up through the socket
      const leafMat = std({ color: 0x6cc23a, roughness: 0.6, side: THREE.DoubleSide });
      mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.14, 5), leafMat, group, [0.12, 0.08, 0.1]);
      for (const s of [-1, 1]) {
        mesh(new THREE.SphereGeometry(0.035, 8, 4), leafMat, group, [0.12 + s * 0.035, 0.15, 0.1], [0, 0, s * 0.6], [1, 0.25, 0.6]);
      }
    },
    buildFrame(group, fx) {
      const wood = weatheredWood(aniso);
      const plankMats = [0xb89a7a, 0xa88a6a, 0xc0a588].map((tint) =>
        std({ color: tint, map: offsetClone(wood.map, 1), bumpMap: offsetClone(wood.bumpMap, 1), bumpScale: 0.035, roughness: 0.92, metalness: 0 }),
      );
      plankMats.forEach((m) => {
        if (m.map) m.map.repeat.set(2.4, 0.35);
        if (m.bumpMap) m.bumpMap.repeat.set(2.4, 0.35);
      });
      const W = CHASSIS_W + 0.2;
      const D = CHASSIS_D + 0.2;
      const T = 0.3; // plank thickness
      const H = 0.42;
      const topY = 0.09;
      const y = topY - H / 2;
      const r = seeded(21);
      mesh(new RoundedBoxGeometry(W, H, T, 3, 0.05), plankMats[0], group, [0, y, D / 2 - T / 2], [0, 0, 0.004]);
      mesh(new RoundedBoxGeometry(W - 0.04, H - 0.02, T, 3, 0.05), plankMats[1], group, [0, y, -D / 2 + T / 2], [0, 0, -0.005]);
      const sideMats = [plankMats[2].clone(), plankMats[1].clone()];
      sideMats.forEach((m) => {
        m.map = offsetClone(wood.map, 1);
        m.bumpMap = offsetClone(wood.bumpMap, 1);
        m.map!.repeat.set(0.35, 1.1);
        m.map!.rotation = Math.PI / 2;
        m.bumpMap!.repeat.set(0.35, 1.1);
        m.bumpMap!.rotation = Math.PI / 2;
      });
      mesh(new RoundedBoxGeometry(T, H - 0.03, D - T * 2 + 0.02, 3, 0.05), sideMats[0], group, [-W / 2 + T / 2, y - 0.01, 0]);
      mesh(new RoundedBoxGeometry(T, H - 0.03, D - T * 2 + 0.02, 3, 0.05), sideMats[1], group, [W / 2 - T / 2, y - 0.01, 0]);
      // base board
      mesh(new THREE.BoxGeometry(W - 0.2, 0.08, D - 0.2), std({ color: 0x2a1f14, roughness: 1 }), group, [0, -0.31, 0]);
      // wooden pegs
      const pegMat = std({ color: 0x5a3e22, roughness: 0.85 });
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 10), pegMat, group, [px * (W / 2 - 0.15), topY + 0.005, pz * (D / 2 - 0.15)]);
      }

      // moss clumps along the rim, heaviest on the corners
      const moss = mossTexture(aniso);
      const mossMat = std({ color: 0x86b452, map: moss.map, bumpMap: moss.bumpMap, bumpScale: 0.03, roughness: 1 });
      const mossGeo = roughenGeometry(new THREE.IcosahedronGeometry(1, 1), 0.35, 77);
      const mossCount = 90;
      const mossInst = new THREE.InstancedMesh(mossGeo, mossMat, mossCount);
      mossInst.castShadow = true;
      mossInst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      const mossColor = new THREE.Color();
      for (let i = 0; i < mossCount; i++) {
        const side = r();
        let px: number;
        let pz: number;
        let py = topY + 0.01;
        if (side < 0.34) {
          // front plank, bias to left corner
          px = -W / 2 + Math.pow(r(), 1.7) * W;
          pz = D / 2 - T / 2 + (r() - 0.5) * T;
          if (r() > 0.75) {
            pz = D / 2 + 0.01;
            py = topY - r() * 0.3;
          }
        } else if (side < 0.62) {
          px = -W / 2 + T / 2 + (r() - 0.5) * T;
          pz = -D / 2 + r() * D;
        } else if (side < 0.82) {
          px = W / 2 - Math.pow(r(), 2) * W * 0.6;
          pz = -D / 2 + T / 2 + (r() - 0.5) * T;
        } else {
          px = W / 2 - T / 2 + (r() - 0.5) * T;
          pz = D / 2 - Math.pow(r(), 1.5) * D * 0.5;
        }
        const s = 0.04 + r() * 0.09;
        dummy.position.set(px, py, pz);
        dummy.rotation.set(r() * 3, r() * 3, r() * 3);
        dummy.scale.set(s * 1.3, s * 0.55, s * 1.1);
        dummy.updateMatrix();
        mossInst.setMatrixAt(i, dummy.matrix);
        mossColor.setHSL(0.24 + r() * 0.06, 0.45 + r() * 0.2, 0.32 + r() * 0.16);
        mossInst.setColorAt(i, mossColor);
      }
      group.add(mossInst);

      // vines draped over the frame with leaves
      const vineMat = std({ color: 0x2f4a1c, roughness: 0.8 });
      const vineCurves = [
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-W / 2 - 0.05, -0.32, -D / 2 + 0.4),
          new THREE.Vector3(-W / 2 - 0.02, 0.05, -D / 2 + 0.7),
          new THREE.Vector3(-W / 2 + 0.15, topY + 0.03, -0.2),
          new THREE.Vector3(-W / 2 + 0.12, topY + 0.02, 0.6),
          new THREE.Vector3(-W / 2 + 0.6, topY + 0.03, D / 2 - 0.12),
          new THREE.Vector3(-W / 2 + 1.4, topY + 0.0, D / 2 + 0.04),
          new THREE.Vector3(-W / 2 + 2.0, -0.12, D / 2 + 0.06),
          new THREE.Vector3(-W / 2 + 2.6, -0.3, D / 2 + 0.05),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(W / 2 - 2.2, topY + 0.02, -D / 2 + 0.12),
          new THREE.Vector3(W / 2 - 1.0, topY + 0.03, -D / 2 + 0.1),
          new THREE.Vector3(W / 2 - 0.15, topY + 0.03, -D / 2 + 0.2),
          new THREE.Vector3(W / 2 + 0.03, -0.05, -0.3),
          new THREE.Vector3(W / 2 + 0.04, -0.3, 0.4),
        ]),
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(W / 2 - 0.5, topY + 0.02, D / 2 - 0.1),
          new THREE.Vector3(W / 2 - 0.1, topY - 0.02, D / 2 + 0.03),
          new THREE.Vector3(W / 2 - 0.6, -0.15, D / 2 + 0.06),
          new THREE.Vector3(W / 2 - 1.2, -0.28, D / 2 + 0.05),
        ]),
      ];
      const leafShape = new THREE.Shape();
      leafShape.moveTo(0, 0);
      leafShape.quadraticCurveTo(0.5, 0.35, 0, 1);
      leafShape.quadraticCurveTo(-0.5, 0.35, 0, 0);
      const leafGeo = new THREE.ShapeGeometry(leafShape, 5);
      const leafMat = std({ color: 0xffffff, roughness: 0.55, side: THREE.DoubleSide });
      const leafCount = 110;
      const leaves = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
      leaves.castShadow = true;
      const leafBase: Array<{ p: THREE.Vector3; rx: number; ry: number; rz: number; s: number; ph: number }> = [];
      let li = 0;
      for (const curve of vineCurves) {
        mesh(new THREE.TubeGeometry(curve, 64, 0.016, 5, false), vineMat, group);
        const per = Math.floor(leafCount / vineCurves.length);
        for (let k = 0; k < per && li < leafCount; k++, li++) {
          const p = curve.getPointAt((k + r()) / per);
          leafBase.push({ p, rx: r() * Math.PI - Math.PI / 2, ry: r() * Math.PI * 2, rz: r() * 1.2 - 0.6, s: 0.06 + r() * 0.06, ph: r() * 6 });
          mossColor.setHSL(0.26 + r() * 0.08, 0.55 + r() * 0.2, 0.28 + r() * 0.15);
          leaves.setColorAt(li, mossColor);
        }
      }
      leaves.count = li;
      group.add(leaves);

      // mushrooms at the back-right corner
      const capMat = std({ color: 0xb2452a, roughness: 0.55 });
      const stemMat = std({ color: 0xe8dcc4, roughness: 0.8 });
      for (const [mx, mz, ms] of [[W / 2 - 0.12, -D / 2 + 0.05, 1], [W / 2 + 0.02, -D / 2 + 0.25, 0.7], [W / 2 - 0.3, -D / 2 - 0.02, 0.55]] as const) {
        mesh(new THREE.CylinderGeometry(0.02 * ms, 0.026 * ms, 0.1 * ms, 8), stemMat, group, [mx, topY + 0.05 * ms, mz]);
        mesh(new THREE.SphereGeometry(0.06 * ms, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat, group, [mx, topY + 0.09 * ms, mz]);
      }

      // fireflies that idle around the board
      const flyMat = new THREE.MeshBasicMaterial({ color: 0xd8ff6a, toneMapped: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const flies: Array<{ m: THREE.Mesh; base: THREE.Vector3; ph: number; sp: number }> = [];
      for (let k = 0; k < 10; k++) {
        const m = mesh(new THREE.SphereGeometry(0.018, 6, 4), flyMat, group, undefined, undefined, undefined, false);
        flies.push({ m, base: new THREE.Vector3(rand(-W / 2, W / 2), rand(0.35, 0.9), rand(-D / 2, D / 2 + 0.3)), ph: rand(0, 6), sp: rand(0.4, 1) });
      }

      const fxLeaves = fx.leaves(60);
      const glow = fx.dots(30);
      let idle = 1;
      return {
        update(dt, t, g) {
          for (let i = 0; i < leafBase.length; i++) {
            const L = leafBase[i];
            dummy.position.copy(L.p);
            dummy.rotation.set(L.rx + Math.sin(t * 1.4 + L.ph) * 0.12, L.ry, L.rz + Math.sin(t * 1.1 + L.ph) * 0.1);
            dummy.scale.setScalar(L.s);
            dummy.updateMatrix();
            leaves.setMatrixAt(i, dummy.matrix);
          }
          leaves.instanceMatrix.needsUpdate = true;
          for (const f of flies) {
            f.m.position.set(
              f.base.x + Math.sin(t * f.sp + f.ph) * 0.35,
              f.base.y + Math.sin(t * f.sp * 1.7 + f.ph) * 0.12,
              f.base.z + Math.cos(t * f.sp * 0.8 + f.ph) * 0.25,
            );
            f.m.scale.setScalar(0.6 + Math.max(0, Math.sin(t * 3 + f.ph)) * 0.8 + g);
          }
          idle -= dt;
          if (fx.enabled && idle <= 0) {
            idle = rand(0.8, 1.8);
            const c = vineCurves[Math.floor(Math.random() * vineCurves.length)].getPointAt(Math.random());
            fxLeaves.spawn({ x: c.x, y: c.y + 0.05, z: c.z, vy: 0.1, gravity: -0.5, drag: 2.5, flutter: 0.5, spin: 3, life: 2.4, size: 0.07, fade: 'late', floorY: -0.34, color: 0x6aa83a });
          }
        },
        onPress(x, y, z, correct) {
          fx.rings.spawn(x, 0.03, z, correct ? 0x6cff3a : 0xff2a10, 0.6, 0.45);
          const cols = correct ? [0x5fae3a, 0x8bd14a, 0x3f8a2a, 0xa8d85a, 0xc9a23a] : [0x8a5a2a, 0x6a4a2a];
          const n = correct ? 6 : 3;
          for (let i = 0; i < n; i++) {
            fxLeaves.spawn({
              x, y, z,
              vx: rand(-0.7, 0.7), vz: rand(-0.6, 0.6), vy: rand(1.4, 2.4),
              gravity: -1.8, drag: 2.2, flutter: 0.6, spin: rand(3, 7), life: rand(1.1, 1.6), size: rand(0.06, 0.09),
              fade: 'late', color: cols[i % cols.length],
            });
          }
          for (let i = 0; i < (correct ? 5 : 2); i++) {
            glow.spawn({ x: x + rand(-0.1, 0.1), y, z: z + rand(-0.1, 0.1), vy: rand(0.4, 1.0), vx: rand(-0.3, 0.3), vz: rand(-0.3, 0.3), flutter: 0.3, life: rand(0.8, 1.2), size: 0.022, fade: 'bell', color: correct ? 0xd0ff6a : 0xff6a3a });
          }
        },
      };
    },
  };
}

/* ================================================================== */
/* MOON — titanium frame, lunar-dust caps, cyan lighting               */
/* ================================================================== */
function moonSkin(aniso: number): KeyboardSkinDef {
  const getGeo = capCache();
  const dust = regolith(aniso);
  const capShape = { height: 0.11, radius: 0.09, taperX: 0.9, taperZ: 0.9, dish: -0.014, bevel: 0.03, bevelSegments: 3, spherical: true };
  const capBase = std({ color: 0xc4c6cb, roughness: 0.95, metalness: 0.04, map: dust.map, bumpMap: dust.bumpMap, bumpScale: 0.02 });
  const modBase = std({ color: 0x7c8089, roughness: 0.9, metalness: 0.1, map: dust.map, bumpMap: dust.bumpMap, bumpScale: 0.02 });

  return {
    id: 'moon',
    palette: {
      accent: 0x2ee4ff,
      accentHot: 0xc0fcff,
      ledIdle: 0x20c6ff,
      ledIdleIntensity: 1.1,
      underglow: 0x1cb6ff,
      underglowIntensity: 0.22,
      lightColor: 0x5ad8ff,
      lightIntensity: 6,
      fillIntensity: 2.6,
    },
    legendFont: '700 {size}px "Barlow Condensed", "Plus Jakarta Sans", sans-serif',
    missing: new Set(['MINUS', 'ALT_R']),
    cracked: new Set(['CMD_L']),
    plateMaterial: () => std({ color: 0x15181f, roughness: 0.4, metalness: 0.8 }),
    plateGlowMaterial: () => new THREE.MeshBasicMaterial({ color: 0x1cb6ff, toneMapped: false, transparent: true, opacity: 0.85 }),
    switchMaterials: () => ({
      housing: std({ color: 0xdfe6ee, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.6 }),
      stem: std({ color: 0x40e8ff, emissive: 0x20c8ff, emissiveIntensity: 1.2, roughness: 0.3, toneMapped: false }),
      metal: std({ color: 0xe0e4ea, roughness: 0.18, metalness: 1 }),
      pad: std({ color: 0xd8b25a, roughness: 0.25, metalness: 0.9 }),
    }),
    buildCap(spec, damage, index) {
      const isSpace = spec.id === 'SPACE';
      const geometry = getGeo(`${spec.keyW.toFixed(3)}${isSpace}`, () => keycapGeometry(spec.keyW, spec.keyD, isSpace, capShape));
      const mod = isModifier(spec.id);
      const material = (mod ? modBase : capBase).clone();
      material.map = offsetClone(dust.map, 1.4);
      const ls = legendSize(spec, 0.74);
      return {
        geometry,
        material,
        capY: 0.05,
        legendY: 0.05 + capShape.height + capShape.bevel - 0.007,
        legendW: ls.w,
        legendD: ls.d,
        legendColor: mod ? 0xe6f2ff : 0x2a323e,
        legendLit: 0x9ff8ff,
        restRotX: 0,
        restRotZ: 0,
        litMix: 0.3,
        litEmissive: 0x20d0ff,
        baseEmissive: 0x000000,
        baseEmissiveIntensity: 0,
        crackSeed: damage === 'cracked' ? index + 9 : undefined,
      };
    },
    decorateBrokenSwitch(group) {
      const dustMat = std({ color: 0xa8aab0, roughness: 1, map: dust.map });
      mesh(new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), dustMat, group, [0.02, 0.0, 0.04], undefined, [1.1, 0.18, 0.9]);
      // micro-meteorite scorch
      mesh(new THREE.CircleGeometry(0.06, 12), std({ color: 0x2a2c30, roughness: 1 }), group, [-0.12, 0.04, -0.1], [-Math.PI / 2, 0, 0], undefined, false);
    },
    buildFrame(group, fx) {
      const ti = titaniumPanels(aniso);
      const tiMat = phys({
        color: 0xe2e6ec,
        metalness: 0.9,
        roughness: 0.32,
        bumpMap: ti.bumpMap,
        bumpScale: 0.006,
        roughnessMap: ti.roughnessMap,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.4,
      });
      const W = CHASSIS_W + 0.22;
      const D = CHASSIS_D + 0.18;
      const frameGeo = rimFrameGeometry(chamferRectShape(W, D, 0.34), HOLE_W, HOLE_D, 0.4, 0.09, 0.025, 2, 0.02);
      mesh(frameGeo, tiMat, group);
      const darkTi = std({ color: 0x2a2e36, roughness: 0.35, metalness: 0.85 });
      mesh(solidSlabGeometry(chamferRectShape(W - 0.2, D - 0.2, 0.28), 0.08, -0.3, 0.01), darkTi, group);

      // cyan light bars inset in the front face + chevrons on the chamfers
      const cyan = emissive(0x2ee4ff, 2.4);
      mesh(new THREE.BoxGeometry(W * 0.34, 0.03, 0.02), cyan, group, [-W * 0.22, -0.12, D / 2 + 0.03], undefined, undefined, false);
      mesh(new THREE.BoxGeometry(W * 0.34, 0.03, 0.02), cyan, group, [W * 0.22, -0.12, D / 2 + 0.03], undefined, undefined, false);
      mesh(new THREE.BoxGeometry(0.02, 0.03, D * 0.5), cyan, group, [-W / 2 - 0.03, -0.12, 0], undefined, undefined, false);
      mesh(new THREE.BoxGeometry(0.02, 0.03, D * 0.5), cyan, group, [W / 2 + 0.03, -0.12, 0], undefined, undefined, false);
      for (const sx of [-1, 1]) {
        mesh(new THREE.BoxGeometry(0.36, 0.03, 0.02), cyan, group, [sx * (W / 2 - 0.12), -0.12, D / 2 - 0.12], [0, sx * Math.PI / 4, 0], undefined, false);
      }
      // centre sensor window
      mesh(new THREE.BoxGeometry(0.5, 0.08, 0.02), std({ color: 0x0b1018, roughness: 0.1, metalness: 0.6 }), group, [0, -0.12, D / 2 + 0.03]);
      const eye = mesh(new THREE.BoxGeometry(0.16, 0.022, 0.025), emissive(0x2ee4ff, 3), group, [0, -0.12, D / 2 + 0.04], undefined, undefined, false);

      // side thruster pods
      const podMat = phys({ color: 0xc0c5cc, metalness: 1, roughness: 0.3, clearcoat: 0.4 });
      const ringMats: THREE.MeshStandardMaterial[] = [];
      for (const sx of [-1, 1]) {
        const pod = mesh(new THREE.CylinderGeometry(0.13, 0.15, D * 0.55, 20), podMat, group, [sx * (W / 2 + 0.1), -0.12, 0], [Math.PI / 2, 0, 0]);
        void pod;
        for (const zz of [-0.45, 0, 0.45]) {
          const rm = emissive(0x2ee4ff, 2);
          ringMats.push(rm);
          mesh(new THREE.TorusGeometry(0.145, 0.012, 6, 24), rm, group, [sx * (W / 2 + 0.1), -0.12, zz], [0, Math.PI / 2, 0], undefined, false);
        }
        mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.08, 20), darkTi, group, [sx * (W / 2 + 0.1), -0.12, D * 0.3], [Math.PI / 2, 0, 0]);
      }

      // hex vents
      const ventMat = std({ color: 0x0e1116, roughness: 0.6, metalness: 0.5 });
      for (const sx of [-1, 1])
        for (let k = 0; k < 3; k++)
          mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 6), ventMat, group, [sx * (W / 2 - 0.65 - k * 0.09), -0.03, D / 2 + 0.03], [Math.PI / 2, 0, 0], undefined, false);

      // antenna mast with blinking beacon
      mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.55, 6), podMat, group, [-W / 2 + 0.2, 0.36, -D / 2 + 0.15]);
      const beaconMat = emissive(0xff3a3a, 3);
      const beacon = mesh(new THREE.SphereGeometry(0.025, 10, 8), beaconMat, group, [-W / 2 + 0.2, 0.65, -D / 2 + 0.15], undefined, undefined, false);
      void beacon;

      // lunar dust drifts settled on the rim
      const dustPatchMat = new THREE.MeshBasicMaterial({ map: softSprite(), color: 0x9a9ea6, transparent: true, opacity: 0.55, depthWrite: false });
      const r = seeded(5);
      for (let k = 0; k < 10; k++) {
        const onFront = r() > 0.4;
        const px = onFront ? -W / 2 + r() * W : (r() > 0.5 ? 1 : -1) * (W / 2 - 0.12);
        const pz = onFront ? D / 2 - 0.12 : -D / 2 + r() * D;
        mesh(new THREE.PlaneGeometry(0.4 + r() * 0.4, 0.2 + r() * 0.15), dustPatchMat, group, [px, 0.093, pz], [-Math.PI / 2, 0, r() * 3], undefined, false);
      }

      // floating dust motes (low gravity)
      const moteCount = 160;
      const moteGeo = new THREE.BufferGeometry();
      const motePos = new Float32Array(moteCount * 3);
      const moteSeed = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        motePos[i * 3] = rand(-W / 2 - 0.6, W / 2 + 0.6);
        motePos[i * 3 + 1] = rand(0.05, 1.2);
        motePos[i * 3 + 2] = rand(-D / 2 - 0.4, D / 2 + 0.6);
        moteSeed[i] = Math.random() * 10;
      }
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      const motes = new THREE.Points(
        moteGeo,
        new THREE.PointsMaterial({ map: softSprite(), color: 0xcfe6ff, size: 0.035, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      group.add(motes);

      const puffs = fx.sprites(40);
      (puffs.mesh.material as THREE.MeshBasicMaterial).opacity = 0.5;
      const sparkles = fx.dots(50);
      return {
        update(dt, t, g) {
          cyan.emissiveIntensity = 2.0 + Math.sin(t * 1.6) * 0.4 + g * 2.5;
          ringMats.forEach((m, i) => (m.emissiveIntensity = 1.4 + Math.max(0, Math.sin(t * 3 - i * 0.9)) * 1.6 + g * 2));
          beaconMat.emissiveIntensity = Math.sin(t * 4) > 0.6 ? 4 : 0.3;
          (eye.material as THREE.MeshStandardMaterial).emissiveIntensity = 2.5 + Math.sin(t * 5) * 0.8 + g * 3;
          const p = moteGeo.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < moteCount; i++) {
            let yy = p.getY(i) + dt * (0.03 + 0.02 * Math.sin(t + moteSeed[i]));
            if (yy > 1.3) yy = 0.05;
            p.setXYZ(i, p.getX(i) + Math.sin(t * 0.3 + moteSeed[i]) * dt * 0.04, yy, p.getZ(i) + Math.cos(t * 0.25 + moteSeed[i]) * dt * 0.03);
          }
          p.needsUpdate = true;
        },
        onPress(x, y, z, correct) {
          fx.rings.spawn(x, 0.03, z, correct ? 0x2ee4ff : 0xff2a3a, 0.65, 0.55);
          for (let i = 0; i < (correct ? 6 : 4); i++) {
            const a = Math.random() * Math.PI * 2;
            puffs.spawn({
              x, y: y - 0.02, z,
              vx: Math.cos(a) * rand(0.25, 0.55), vz: Math.sin(a) * rand(0.2, 0.45), vy: rand(0.15, 0.45),
              gravity: -0.25, drag: 1.4, grow: 0.22, life: rand(1.1, 1.6), size: rand(0.08, 0.14), fade: 'bell',
              color: correct ? 0x5a6474 : 0x6a3a40,
            });
          }
          for (let i = 0; i < (correct ? 9 : 3); i++) {
            sparkles.spawn({
              x, y, z,
              vx: rand(-0.6, 0.6), vz: rand(-0.6, 0.6), vy: rand(0.8, 1.6),
              gravity: -1.0, drag: 0.6, spin: 6, life: rand(0.7, 1.1), size: rand(0.012, 0.022), fade: 'bell',
              color: correct ? (i % 3 === 0 ? 0xffffff : 0x40e8ff) : 0xff4050,
            });
          }
        },
      };
    },
  };
}

/* ================================================================== */
/* FACTORY — heavy steel, hazard stripes, gears & pistons              */
/* ================================================================== */
function factorySkin(aniso: number): KeyboardSkinDef {
  const getGeo = capCache();
  const steel = scratchedSteel(aniso);
  const hazard = hazardStripes(aniso);
  const capShape = { height: 0.14, radius: 0.02, taperX: 0.95, taperZ: 0.95, dish: 0, bevel: 0.03, bevelSegments: 1 };
  const YELLOW_KEYS = new Set(['GRAVE', 'ENTER', 'BACKSPACE']);
  const steelCap = std({ color: 0xd4d7da, metalness: 0.45, roughness: 0.48, map: steel.map, roughnessMap: steel.roughnessMap, bumpMap: steel.bumpMap, bumpScale: 0.01, envMapIntensity: 1.2 });
  const darkCap = std({ color: 0x5a5e64, metalness: 0.55, roughness: 0.52, map: steel.map, roughnessMap: steel.roughnessMap, bumpMap: steel.bumpMap, bumpScale: 0.01 });
  const yellowCap = std({ color: 0xf2b705, metalness: 0.25, roughness: 0.6, roughnessMap: steel.roughnessMap, bumpMap: steel.bumpMap, bumpScale: 0.012 });
  const spaceCap = std({ color: 0xffffff, metalness: 0.3, roughness: 0.6, map: hazard.map, bumpMap: steel.bumpMap, bumpScale: 0.01 });

  return {
    id: 'factory',
    palette: {
      accent: 0xffb31a,
      accentHot: 0xffe28a,
      ledIdle: 0xff9a10,
      ledIdleIntensity: 0.9,
      underglow: 0xff9a1a,
      underglowIntensity: 0.3,
      lightColor: 0xffaa33,
      lightIntensity: 6,
      fillIntensity: 2,
    },
    legendFont: '400 {size}px "Archivo Black", Impact, sans-serif',
    missing: new Set(['EQUAL', 'BACKSLASH', 'FN']),
    cracked: new Set(['RSHIFT', 'K']),
    plateMaterial: () => std({ color: 0x232528, roughness: 0.6, metalness: 0.8, map: steel.map }),
    plateGlowMaterial: () => new THREE.MeshBasicMaterial({ color: 0xff9a10, toneMapped: false, transparent: true, opacity: 0.85 }),
    switchMaterials: () => ({
      housing: std({ color: 0x3a3d42, roughness: 0.45, metalness: 0.7 }),
      stem: std({ color: 0xffc21a, emissive: 0xff9a00, emissiveIntensity: 0.45, roughness: 0.35 }),
      metal: std({ color: 0xb8bcc2, roughness: 0.3, metalness: 1 }),
      pad: std({ color: 0xb87333, roughness: 0.35, metalness: 0.9 }),
    }),
    buildCap(spec, damage, index) {
      const isSpace = spec.id === 'SPACE';
      const geometry = getGeo(`${spec.keyW.toFixed(3)}${isSpace}`, () => keycapGeometry(spec.keyW, spec.keyD, isSpace, capShape));
      const yellow = YELLOW_KEYS.has(spec.id);
      const mod = !yellow && isModifier(spec.id);
      let material: THREE.MeshStandardMaterial;
      if (isSpace) {
        material = spaceCap.clone();
        const m = hazard.map!.clone();
        m.repeat.set(1 / (spec.keyW * 0.95), 1 / (spec.keyD * 0.9));
        m.offset.set(0.5, 0.5);
        m.needsUpdate = true;
        material.map = m;
      } else {
        material = (yellow ? yellowCap : mod ? darkCap : steelCap).clone();
        if (material.map) material.map = offsetClone(steel.map, 1.2);
      }
      const ls = legendSize(spec, 0.74);
      return {
        geometry,
        material,
        capY: 0.05,
        legendY: 0.05 + capShape.height + capShape.bevel + 0.001,
        legendW: ls.w,
        legendD: ls.d,
        legendColor: isSpace ? 0xffffff : mod ? 0xf2b705 : 0x141414,
        legendLit: 0xffd84a,
        restRotX: 0,
        restRotZ: damage === 'cracked' ? 0.05 : 0,
        litMix: yellow ? 0.15 : 0.35,
        litEmissive: 0xff9a10,
        baseEmissive: 0x000000,
        baseEmissiveIntensity: 0,
        crackSeed: damage === 'cracked' ? index + 21 : undefined,
      };
    },
    decorateBrokenSwitch(group, _spec, mats) {
      // oil stain + loose hex bolt beside the exposed switch
      mesh(new THREE.CircleGeometry(0.2, 16), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.8 }), group, [0.03, 0.011, 0.02], [-Math.PI / 2, 0, 0], [1, 0.75, 1], false);
      mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), mats.metal, group, [0.18, 0.03, 0.12], [0.3, 0.5, 1.4]);
    },
    buildFrame(group, fx) {
      const W = CHASSIS_W + 0.36;
      const D = CHASSIS_D + 0.3;
      const steelMat = std({
        color: 0x5a5f66,
        metalness: 0.88,
        roughness: 0.5,
        map: offsetClone(steel.map, 1),
        roughnessMap: steel.roughnessMap,
        bumpMap: offsetClone(steel.bumpMap, 1),
        bumpScale: 0.012,
        envMapIntensity: 1.1,
      });
      (steelMat.map as THREE.Texture).repeat.set(0.4, 0.4);
      (steelMat.bumpMap as THREE.Texture).repeat.set(0.4, 0.4);
      const frameGeo = rimFrameGeometry(chamferRectShape(W, D, 0.16), HOLE_W, HOLE_D, 0.46, 0.1, 0.03, 1, 0.02);
      mesh(frameGeo, steelMat, group);
      mesh(solidSlabGeometry(chamferRectShape(W + 0.06, D + 0.06, 0.18), 0.09, -0.33, 0.02, 1), std({ color: 0x2a2c30, metalness: 0.8, roughness: 0.6 }), group);

      // hazard stripe band across the front face
      const hz = hazard.map!.clone();
      hz.repeat.set(W * 2.2, 1);
      hz.needsUpdate = true;
      mesh(new THREE.BoxGeometry(W * 0.94, 0.15, 0.02), std({ map: hz, roughness: 0.65, metalness: 0.2 }), group, [0, -0.14, D / 2 + 0.01]);
      // hazard plates on the rear corners of the rim
      const hz2 = hazard.map!.clone();
      hz2.repeat.set(1.2, 0.6);
      hz2.needsUpdate = true;
      const hzMat = std({ map: hz2, roughness: 0.6, metalness: 0.2 });
      for (const sx of [-1, 1]) mesh(new THREE.PlaneGeometry(0.9, 0.11), hzMat, group, [sx * (W / 2 - 0.6), 0.102, -D / 2 + 0.09], [-Math.PI / 2, 0, 0], undefined, false);

      // hex bolts along the rim
      const boltMat = std({ color: 0xa9adb3, metalness: 1, roughness: 0.32 });
      const boltGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.035, 6);
      const boltPos: Array<[number, number]> = [];
      for (let k = 0; k <= 8; k++) {
        const x = -W / 2 + 0.25 + (k * (W - 0.5)) / 8;
        boltPos.push([x, D / 2 - 0.1], [x, -D / 2 + 0.1]);
      }
      for (const z of [-0.7, 0, 0.7]) boltPos.push([-W / 2 + 0.11, z], [W / 2 - 0.11, z]);
      const bolts = new THREE.InstancedMesh(boltGeo, boltMat, boltPos.length);
      const dm = new THREE.Object3D();
      boltPos.forEach(([x, z], i) => {
        dm.position.set(x, 0.115, z);
        dm.rotation.set(0, i * 0.37, 0);
        dm.updateMatrix();
        bolts.setMatrixAt(i, dm.matrix);
      });
      bolts.castShadow = true;
      group.add(bolts);

      // rear coolant pipe with elbows
      const pipeMat = std({ color: 0x9a5a34, metalness: 0.85, roughness: 0.45, map: steel.map });
      const pipeY = 0.04;
      const pipeZ = -D / 2 - 0.08;
      mesh(new THREE.CylinderGeometry(0.06, 0.06, W - 0.6, 16), pipeMat, group, [0, pipeY, pipeZ], [0, 0, Math.PI / 2]);
      for (const sx of [-1, 1]) {
        mesh(new THREE.TorusGeometry(0.15, 0.06, 10, 16, Math.PI / 2), pipeMat, group, [sx * (W / 2 - 0.3), pipeY - 0.15, pipeZ], [0, 0, sx > 0 ? 0 : Math.PI / 2]);
        mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16), boltMat, group, [sx * (W / 2 - 0.3 - 0.0), pipeY, pipeZ], [0, 0, Math.PI / 2]);
      }

      // pistons at the rear corners
      const housingMat = std({ color: 0x33363b, metalness: 0.8, roughness: 0.5 });
      const chromeMat = std({ color: 0xe8eaee, metalness: 1, roughness: 0.12 });
      const rods: THREE.Mesh[] = [];
      for (const sx of [-1, 1]) {
        const px = sx * (W / 2 - 0.05);
        const pz = -D / 2 - 0.02;
        mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.32, 14), housingMat, group, [px, 0.05, pz]);
        mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 6), boltMat, group, [px, 0.22, pz]);
        rods.push(mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 10), chromeMat, group, [px, 0.3, pz]));
      }

      // gears turning on both side faces
      const gearMat = std({ color: 0x8a8e94, metalness: 0.95, roughness: 0.35, map: steel.map });
      const brassMat = std({ color: 0xc89a4a, metalness: 0.95, roughness: 0.3 });
      const gears: Array<{ m: THREE.Mesh; dir: number; ratio: number }> = [];
      for (const sx of [-1, 1]) {
        const big = mesh(gearGeometry(14, 0.24, 0.2, 0.04, 0.05), gearMat, group, [sx * (W / 2 + 0.035), -0.1, -0.35], [0, Math.PI / 2, 0]);
        const small = mesh(gearGeometry(9, 0.155, 0.12, 0.03, 0.05), brassMat, group, [sx * (W / 2 + 0.035), -0.07, 0.04], [0, Math.PI / 2, 0]);
        gears.push({ m: big, dir: 1, ratio: 1 }, { m: small, dir: -1, ratio: 14 / 9 });
      }

      // amber warning beacon (back-right)
      const beaconMat = new THREE.MeshStandardMaterial({ color: 0xffa020, emissive: 0xff9000, emissiveIntensity: 1.5, transparent: true, opacity: 0.9, toneMapped: false });
      mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.06, 14), housingMat, group, [W / 2 - 0.4, 0.13, -D / 2 + 0.1]);
      mesh(new THREE.SphereGeometry(0.065, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), beaconMat, group, [W / 2 - 0.4, 0.16, -D / 2 + 0.1], undefined, undefined, false);
      const cage = mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, wireframe: true }), group, [W / 2 - 0.4, 0.2, -D / 2 + 0.1], undefined, undefined, false);
      void cage;

      const sparks = fx.sparks(80);
      const steam = fx.sprites(30);
      (steam.mesh.material as THREE.MeshBasicMaterial).opacity = 0.45;
      let spin = 0;
      let kick = 0;
      let drip = 1.5;
      return {
        update(dt, t, g) {
          spin += dt * (0.6 + g * 5);
          kick = Math.max(0, kick - dt * 3);
          for (const G of gears) G.m.rotation.x = spin * G.dir * G.ratio;
          rods.forEach((rd, i) => (rd.position.y = 0.3 + Math.sin(t * 2.2 + i * Math.PI) * 0.035 + kick * 0.12));
          beaconMat.emissiveIntensity = 1.2 + Math.max(0, Math.sin(t * 6)) * 2 + g * 2;
          drip -= dt;
          if (fx.enabled && drip <= 0) {
            drip = rand(1.2, 2.6);
            const sx = Math.random() > 0.5 ? 1 : -1;
            for (let i = 0; i < 4; i++)
              sparks.spawn({ x: sx * (W / 2 - 0.05), y: 0.45, z: -D / 2 - 0.02, vx: rand(-0.4, 0.4), vy: rand(0.2, 0.8), vz: rand(-0.3, 0.3), gravity: -9, bounce: 0.3, floorY: -0.34, life: 0.8, size: 0.012, color: 0xffc040 });
          }
        },
        onPress(x, y, z, correct, wordClear) {
          kick = Math.min(1, kick + (wordClear ? 1 : 0.35));
          fx.rings.spawn(x, 0.03, z, correct ? 0xffb31a : 0xff2a10, 0.55, 0.4);
          const cols = correct ? [0xffd040, 0xffa020, 0xffffff, 0xff7a10] : [0xff3010, 0xff6020];
          for (let i = 0; i < (correct ? 16 : 8); i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = rand(0.8, 2.2);
            sparks.spawn({
              x, y, z,
              vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: rand(1.2, 3),
              gravity: -14, bounce: 0.35, floorY: 0.24, drag: 0.4, life: rand(0.45, 0.8), size: rand(0.01, 0.017),
              color: cols[i % cols.length],
            });
          }
          for (let i = 0; i < 2; i++)
            steam.spawn({ x: x + rand(-0.05, 0.05), y, z, vy: rand(0.5, 0.8), vx: rand(-0.1, 0.1), grow: 0.3, drag: 0.6, life: 0.9, size: 0.08, fade: 'bell', color: 0x8a8a8a });
        },
      };
    },
  };
}

/* ================================================================== */
export function createSkin(theme: WorldTheme, aniso: number): KeyboardSkinDef {
  switch (theme) {
    case 'volcano':
      return volcanoSkin(aniso);
    case 'forest':
      return forestSkin(aniso);
    case 'moon':
      return moonSkin(aniso);
    case 'factory':
      return factorySkin(aniso);
    default:
      return studioSkin(aniso);
  }
}

export type { DamageKind, CapBuild, SwitchMaterials, SkinRuntime, FxKit };
export { KEY_UNIT, isAlphaNumeric };
