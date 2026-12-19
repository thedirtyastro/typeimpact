import * as THREE from 'three';
import { WorldTheme } from './worldThemes';

export interface PbrTextureSet {
  map?: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

function seededNoise(x: number, y: number, seed = 1337): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function fbm2D(x: number, y: number, seed = 1): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    const ix = Math.floor(x * freq);
    const iy = Math.floor(y * freq);
    const fx = x * freq - ix;
    const fy = y * freq - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = seededNoise(ix, iy, seed + i * 17);
    const b = seededNoise(ix + 1, iy, seed + i * 17);
    const c = seededNoise(ix, iy + 1, seed + i * 17);
    const d = seededNoise(ix + 1, iy + 1, seed + i * 17);
    const n = a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    value += n * amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return value;
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  mirrored = false,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  const wrap = mirrored ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return [c, c.getContext('2d')!];
}

const cache = new Map<string, PbrTextureSet>();

export function getCastCharcoalMaps(maxAnisotropy: number): PbrTextureSet {
  const key = 'cast_charcoal';
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 256;
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2D((x / size) * 14, (y / size) * 14, 19);
      const pit = seededNoise(x, y, 71) > 0.96 ? -32 : 0;
      const scratch =
        Math.abs(Math.sin((x * 0.4 + y * 0.9) * 0.08)) > 0.992 ? 26 : 0;
      const bVal = Math.max(0, Math.min(255, Math.round(n * 190 + 40 + pit + scratch)));
      const rVal = Math.max(50, Math.min(220, Math.round(115 + (1 - n) * 85 - scratch)));
      const idx = (y * size + x) * 4;
      bumpImg.data[idx] = bVal;
      bumpImg.data[idx + 1] = bVal;
      bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = rVal;
      roughImg.data[idx + 1] = rVal;
      roughImg.data[idx + 2] = rVal;
      roughImg.data[idx + 3] = 255;
    }
  }
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const set: PbrTextureSet = {
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, 2, 2),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, 2, 2),
  };
  cache.set(key, set);
  return set;
}

export function getBrushedMetalMaps(maxAnisotropy: number): PbrTextureSet {
  const key = 'brushed_metal';
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 256;
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);

  bumpCtx.fillStyle = '#808080';
  bumpCtx.fillRect(0, 0, size, size);
  roughCtx.fillStyle = '#707070';
  roughCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const streak = fbm2D(0.5, y * 0.45, 5);
    const b = Math.round(110 + streak * 50);
    const r = Math.round(68 + (1 - streak) * 60);
    bumpCtx.fillStyle = `rgb(${b},${b},${b})`;
    bumpCtx.fillRect(0, y, size, 1);
    roughCtx.fillStyle = `rgb(${r},${r},${r})`;
    roughCtx.fillRect(0, y, size, 1);
  }

  // Subtle surface scratches
  bumpCtx.strokeStyle = 'rgba(35,35,35,0.45)';
  roughCtx.strokeStyle = 'rgba(210,210,210,0.4)';
  for (let i = 0; i < 26; i++) {
    const sx = seededNoise(i, 1, 91) * size;
    const sy = seededNoise(i, 2, 91) * size;
    const len = 14 + seededNoise(i, 3, 91) * 48;
    const ang = (seededNoise(i, 4, 91) - 0.5) * 0.9;
    bumpCtx.lineWidth = 1;
    bumpCtx.beginPath();
    bumpCtx.moveTo(sx, sy);
    bumpCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    bumpCtx.stroke();

    roughCtx.lineWidth = 1.2;
    roughCtx.beginPath();
    roughCtx.moveTo(sx, sy);
    roughCtx.lineTo(sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
    roughCtx.stroke();
  }

  const set: PbrTextureSet = {
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, 3, 2),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, 3, 2),
  };
  cache.set(key, set);
  return set;
}

export function getPbtKeycapMaps(maxAnisotropy: number): PbrTextureSet {
  const key = 'pbt_keycap';
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 128;
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grain = seededNoise(x, y, 303);
      const dx = x / size - 0.5;
      const dy = y / size - 0.5;
      // Center of keycap has slightly smoother finger-wear sheen; edges are crisper PBT grain
      const centerWear = Math.max(0, 1 - Math.hypot(dx, dy) * 2.1);
      const bVal = Math.round(105 + grain * 65);
      const rVal = Math.round(135 - centerWear * 42 + grain * 30);
      const idx = (y * size + x) * 4;
      bumpImg.data[idx] = bVal;
      bumpImg.data[idx + 1] = bVal;
      bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = rVal;
      roughImg.data[idx + 1] = rVal;
      roughImg.data[idx + 2] = rVal;
      roughImg.data[idx + 3] = 255;
    }
  }
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const set: PbrTextureSet = {
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, 1, 1),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, 1, 1),
  };
  cache.set(key, set);
  return set;
}

export function getCrackedKeycapMaps(maxAnisotropy: number): PbrTextureSet {
  const key = 'cracked_keycap';
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 128;
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);

  bumpCtx.fillStyle = '#929292';
  bumpCtx.fillRect(0, 0, size, size);
  roughCtx.fillStyle = '#888888';
  roughCtx.fillRect(0, 0, size, size);

  // Scuffs + chipped edge gouge
  for (let i = 0; i < 90; i++) {
    const px = seededNoise(i, 7, 12) * size;
    const py = seededNoise(i, 13, 12) * size;
    bumpCtx.fillStyle = seededNoise(i, 3, 9) > 0.5 ? '#b4b4b4' : '#656565';
    bumpCtx.fillRect(px, py, 2, 2);
  }

  // Jagged branching crack
  bumpCtx.strokeStyle = '#181818';
  bumpCtx.lineWidth = 2.6;
  bumpCtx.beginPath();
  bumpCtx.moveTo(14, 10);
  bumpCtx.lineTo(44, 38);
  bumpCtx.lineTo(52, 66);
  bumpCtx.lineTo(86, 84);
  bumpCtx.lineTo(114, 118);
  bumpCtx.stroke();

  bumpCtx.lineWidth = 1.5;
  bumpCtx.beginPath();
  bumpCtx.moveTo(44, 38);
  bumpCtx.lineTo(74, 24);
  bumpCtx.moveTo(52, 66);
  bumpCtx.lineTo(26, 98);
  bumpCtx.stroke();

  roughCtx.strokeStyle = '#e5e5e5';
  roughCtx.lineWidth = 3;
  roughCtx.beginPath();
  roughCtx.moveTo(14, 10);
  roughCtx.lineTo(44, 38);
  roughCtx.lineTo(52, 66);
  roughCtx.lineTo(86, 84);
  roughCtx.lineTo(114, 118);
  roughCtx.stroke();

  const set: PbrTextureSet = {
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, 1, 1),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, 1, 1),
  };
  cache.set(key, set);
  return set;
}

export function getVolcanoRockMaps(maxAnisotropy: number): PbrTextureSet {
  const key = 'volcano_rock';
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 256;
  const [mapC, mapCtx] = makeCanvas(size);
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);
  const [emissiveC, emissiveCtx] = makeCanvas(size);

  const mapImg = mapCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const emImg = emissiveCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 5;
      const v = (y / size) * 5;
      const rock = fbm2D(u, v, 42);
      const grain = fbm2D(u * 2.8, v * 2.8, 17);
      const ridge = Math.abs(fbm2D(u * 1.4, v * 1.4, 99) - 0.5) * 2;
      const crack = ridge < 0.045 ? Math.pow(1 - ridge / 0.045, 2.2) : 0;

      const idx = (y * size + x) * 4;
      const base = 18 + rock * 22 + grain * 10;
      mapImg.data[idx] = Math.min(255, Math.round(base + crack * 155));
      mapImg.data[idx + 1] = Math.min(255, Math.round(base * 0.9 + crack * 44));
      mapImg.data[idx + 2] = Math.min(255, Math.round(base * 0.92 + crack * 6));
      mapImg.data[idx + 3] = 255;

      const b = Math.round((rock * 0.65 + grain * 0.35) * 215 * (1 - crack * 0.85));
      bumpImg.data[idx] = b;
      bumpImg.data[idx + 1] = b;
      bumpImg.data[idx + 2] = b;
      bumpImg.data[idx + 3] = 255;

      const r = Math.round(220 - rock * 35 - crack * 100);
      roughImg.data[idx] = r;
      roughImg.data[idx + 1] = r;
      roughImg.data[idx + 2] = r;
      roughImg.data[idx + 3] = 255;

      emImg.data[idx] = Math.round(crack * 245);
      emImg.data[idx + 1] = Math.round(crack * 72);
      emImg.data[idx + 2] = Math.round(crack * 6);
      emImg.data[idx + 3] = 255;
    }
  }
  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  emissiveCtx.putImageData(emImg, 0, 0);

  const set: PbrTextureSet = {
    map: configureTexture(mapC, true, maxAnisotropy, 2, 2, true),
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, 2, 2, true),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, 2, 2, true),
    emissiveMap: configureTexture(emissiveC, true, maxAnisotropy, 2, 2, true),
  };
  cache.set(key, set);
  return set;
}

export function getBarkMaps(maxAnisotropy: number): PbrTextureSet {
  const key = 'tree_bark';
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 256;
  const [mapC, mapCtx] = makeCanvas(size);
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);

  const mapImg = mapCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Stretched vertical furrows
      const furrow = fbm2D((x / size) * 16, (y / size) * 3.5, 222);
      const moss = fbm2D((x / size) * 5, (y / size) * 5, 55) > 0.63 ? 1 : 0;
      const idx = (y * size + x) * 4;

      const rCol = moss ? 58 + furrow * 26 : 62 + furrow * 42;
      const gCol = moss ? 88 + furrow * 34 : 46 + furrow * 30;
      const bCol = moss ? 44 + furrow * 18 : 34 + furrow * 22;

      mapImg.data[idx] = Math.round(rCol);
      mapImg.data[idx + 1] = Math.round(gCol);
      mapImg.data[idx + 2] = Math.round(bCol);
      mapImg.data[idx + 3] = 255;

      const bVal = Math.round(furrow * 240);
      bumpImg.data[idx] = bVal;
      bumpImg.data[idx + 1] = bVal;
      bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;

      const rVal = Math.round(210 + (1 - furrow) * 40);
      roughImg.data[idx] = rVal;
      roughImg.data[idx + 1] = rVal;
      roughImg.data[idx + 2] = rVal;
      roughImg.data[idx + 3] = 255;
    }
  }
  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  const set: PbrTextureSet = {
    map: configureTexture(mapC, true, maxAnisotropy, 1, 2),
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, 1, 2),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, 1, 2),
  };
  cache.set(key, set);
  return set;
}

export function getRustSteelMaps(maxAnisotropy: number): PbrTextureSet {
  const key = 'rust_steel';
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 256;
  const [mapC, mapCtx] = makeCanvas(size);
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);

  const mapImg = mapCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const grime = fbm2D((x / size) * 7, (y / size) * 7, 404);
      const streak = fbm2D((x / size) * 14, (y / size) * 3, 409);
      const rustMask = Math.max(0, Math.min(1, (grime * 0.65 + streak * 0.35 - 0.45) * 3.1));

      const idx = (y * size + x) * 4;
      const steelR = 54 + grime * 22;
      const steelG = 58 + grime * 22;
      const steelB = 64 + grime * 24;
      const rustR = 128 + streak * 44;
      const rustG = 58 + streak * 22;
      const rustB = 34;

      mapImg.data[idx] = Math.round(steelR + (rustR - steelR) * rustMask);
      mapImg.data[idx + 1] = Math.round(steelG + (rustG - steelG) * rustMask);
      mapImg.data[idx + 2] = Math.round(steelB + (rustB - steelB) * rustMask);
      mapImg.data[idx + 3] = 255;

      const bVal = Math.round(130 + grime * 70 - rustMask * 40);
      bumpImg.data[idx] = bVal;
      bumpImg.data[idx + 1] = bVal;
      bumpImg.data[idx + 2] = bVal;
      bumpImg.data[idx + 3] = 255;

      const rVal = Math.round(95 + rustMask * 135);
      roughImg.data[idx] = rVal;
      roughImg.data[idx + 1] = rVal;
      roughImg.data[idx + 2] = rVal;
      roughImg.data[idx + 3] = 255;
    }
  }
  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Rivet rows & panel seam
  mapCtx.strokeStyle = 'rgba(18,18,22,0.55)';
  mapCtx.lineWidth = 2;
  mapCtx.strokeRect(2, 2, size - 4, size - 4);
  for (let i = 16; i < size; i += 32) {
    for (const ry of [12, size - 12]) {
      mapCtx.fillStyle = '#70747d';
      mapCtx.beginPath();
      mapCtx.arc(i, ry, 3, 0, Math.PI * 2);
      mapCtx.fill();
      bumpCtx.fillStyle = '#ffffff';
      bumpCtx.beginPath();
      bumpCtx.arc(i, ry, 3.2, 0, Math.PI * 2);
      bumpCtx.fill();
    }
  }

  const set: PbrTextureSet = {
    map: configureTexture(mapC, true, maxAnisotropy, 2, 2),
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, 2, 2),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, 2, 2),
  };
  cache.set(key, set);
  return set;
}

export function getFloorTextureSet(
  theme: WorldTheme,
  maxAnisotropy: number,
): PbrTextureSet {
  const key = `floor_${theme}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 256;
  const [mapC, mapCtx] = makeCanvas(size);
  const [bumpC, bumpCtx] = makeCanvas(size);
  const [roughC, roughCtx] = makeCanvas(size);
  let emissiveC: HTMLCanvasElement | undefined;
  let emissiveCtx: CanvasRenderingContext2D | undefined;

  if (theme === 'volcano') {
    [emissiveC, emissiveCtx] = makeCanvas(size);
  }

  const mapImg = mapCtx.createImageData(size, size);
  const bumpImg = bumpCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const emImg = emissiveCtx ? emissiveCtx.createImageData(size, size) : null;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * 8;
      const v = (y / size) * 8;
      const n1 = fbm2D(u, v, 101 + theme.length * 13);
      const n2 = fbm2D(u * 2.5, v * 2.5, 307);
      const idx = (y * size + x) * 4;

      let r = 215;
      let g = 205;
      let b = 190;
      let bump = Math.round(n1 * 170 + n2 * 50);
      let rough = Math.round(170 + n2 * 60);

      if (theme === 'clean') {
        // Warm travertine / brushed concrete studio floor with subtle expansion seams
        const seam = x % 128 < 2 || y % 128 < 2 ? 1 : 0;
        const grain = (n1 - 0.5) * 26 + (n2 - 0.5) * 14;
        r = 214 + grain - seam * 28;
        g = 203 + grain - seam * 28;
        b = 188 + grain - seam * 26;
        bump = seam ? 35 : Math.round(115 + n1 * 70 + n2 * 40);
        rough = seam ? 235 : Math.round(138 + n1 * 75);
      } else if (theme === 'volcano') {
        // Dark volcanic ash & basalt plates with subtle glowing magma fissures
        const fissureDist = Math.abs(fbm2D(u * 1.1, v * 1.1, 88) - 0.5) * 2;
        const glow = fissureDist < 0.042 ? Math.pow(1 - fissureDist / 0.042, 2.2) : 0;
        const basalt = 28 + n1 * 22 + n2 * 10;
        r = basalt + glow * 175;
        g = basalt * 0.9 + glow * 54;
        b = basalt * 0.92 + glow * 8;
        bump = glow > 0.2 ? 22 : Math.round(n1 * 195 + n2 * 45);
        rough = glow > 0.2 ? 105 : Math.round(205 + n2 * 40);
        if (emImg) {
          emImg.data[idx] = Math.round(glow * 240);
          emImg.data[idx + 1] = Math.round(glow * 68);
          emImg.data[idx + 2] = Math.round(glow * 6);
          emImg.data[idx + 3] = 255;
        }
      } else if (theme === 'forest') {
        // Earthy forest humus, moss beds, and scattered stone grit
        const mossPatch = fbm2D(u * 0.9, v * 0.9, 64) > 0.52 ? 1 : 0;
        r = mossPatch ? 64 + n1 * 24 : 76 + n1 * 28;
        g = mossPatch ? 96 + n1 * 32 : 64 + n1 * 22;
        b = mossPatch ? 52 + n1 * 18 : 44 + n1 * 16;
        bump = Math.round(n1 * 185 + n2 * 60);
        rough = Math.round(205 + n2 * 45);
      } else if (theme === 'moon') {
        // Cratered lunar regolith dust
        const speck = seededNoise(x, y, 808) > 0.965 ? 30 : 0;
        const base = 74 + n1 * 36 + speck;
        r = base;
        g = base + 3;
        b = base + 10;
        bump = Math.round(n1 * 175 + n2 * 70);
        rough = Math.round(215 + n2 * 35);
      } else if (theme === 'factory') {
        // Oil-stained steel-plate & industrial concrete floor
        const plateSeam = x % 64 < 2 || y % 64 < 2 ? 1 : 0;
        const oil = fbm2D(u * 0.8, v * 0.8, 515) > 0.62 ? 0.68 : 1;
        const base = (76 + n1 * 26) * oil - plateSeam * 24;
        r = base + 4;
        g = base + 2;
        b = base + 6;
        bump = plateSeam ? 30 : Math.round(115 + n1 * 70 + n2 * 35);
        rough = oil < 1 ? 68 : Math.round(150 + n2 * 65);
      }

      mapImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      mapImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      mapImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      mapImg.data[idx + 3] = 255;

      bumpImg.data[idx] = bump;
      bumpImg.data[idx + 1] = bump;
      bumpImg.data[idx + 2] = bump;
      bumpImg.data[idx + 3] = 255;

      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;
    }
  }

  mapCtx.putImageData(mapImg, 0, 0);
  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  if (emissiveCtx && emImg) {
    emissiveCtx.putImageData(emImg, 0, 0);
  }

  const repeat = theme === 'clean' ? 14 : 10;
  const mirrored = theme === 'volcano' || theme === 'forest' || theme === 'moon';
  const set: PbrTextureSet = {
    map: configureTexture(mapC, true, maxAnisotropy, repeat, repeat, mirrored),
    bumpMap: configureTexture(bumpC, false, maxAnisotropy, repeat, repeat, mirrored),
    roughnessMap: configureTexture(roughC, false, maxAnisotropy, repeat, repeat, mirrored),
    emissiveMap: emissiveC
      ? configureTexture(emissiveC, true, maxAnisotropy, repeat, repeat, mirrored)
      : undefined,
  };
  cache.set(key, set);
  return set;
}
