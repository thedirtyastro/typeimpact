import * as THREE from 'three';

/**
 * Procedural canvas textures used exclusively by the theme-aware keyboards.
 * Every generator is cached, so switching themes never regenerates pixels.
 */

const cache = new Map<string, unknown>();

function cached<T>(key: string, build: () => T): T {
  const hit = cache.get(key);
  if (hit) return hit as T;
  const value = build();
  cache.set(key, value);
  return value;
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function hash(x: number, y: number, seed: number) {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Tileable value-noise fbm (period = size in lattice cells). */
function tileNoise(x: number, y: number, period: number, seed: number, octaves = 4) {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    const p = period * f;
    const xi = Math.floor(x * f);
    const yi = Math.floor(y * f);
    const fx = x * f - xi;
    const fy = y * f - yi;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const w = (a: number) => ((a % p) + p) % p;
    const a = hash(w(xi), w(yi), seed + o * 13);
    const b = hash(w(xi + 1), w(yi), seed + o * 13);
    const c = hash(w(xi), w(yi + 1), seed + o * 13);
    const d = hash(w(xi + 1), w(yi + 1), seed + o * 13);
    v += (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return v / norm;
}

function canvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(
  c: HTMLCanvasElement,
  color: boolean,
  aniso: number,
  repeat: [number, number] = [1, 1],
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

export interface KbTextureSet {
  map?: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
  metalnessMap?: THREE.CanvasTexture;
}

/* ------------------------------------------------------------------ */
/* STUDIO: brushed aluminium (anisotropic streaks)                      */
/* ------------------------------------------------------------------ */
export function brushedAluminium(aniso: number): KbTextureSet {
  return cached('alu', () => {
    const S = 512;
    const [c, ctx] = canvas(S);
    const [rc, rctx] = canvas(S);
    const img = ctx.createImageData(S, S);
    const rimg = rctx.createImageData(S, S);
    const r = rng(77);
    const rows = new Float32Array(S);
    for (let y = 0; y < S; y++) rows[y] = r();
    for (let y = 0; y < S; y++) {
      for (let x = 0; x < S; x++) {
        const streak =
          rows[y] * 0.55 +
          rows[(y + 1) % S] * 0.25 +
          tileNoise(x / 64, y / 2, 8, 3, 2) * 0.2;
        const v = 150 + streak * 70;
        const i = (y * S + x) * 4;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v + 4;
        img.data[i + 3] = 255;
        const rv = 70 + streak * 60;
        rimg.data[i] = rimg.data[i + 1] = rimg.data[i + 2] = rv;
        rimg.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    rctx.putImageData(rimg, 0, 0);
    return {
      bumpMap: tex(c, false, aniso, [2, 2]),
      roughnessMap: tex(rc, false, aniso, [2, 2]),
    };
  });
}

/* Fine PBT keycap grain */
export function pbtGrain(aniso: number): KbTextureSet {
  return cached('pbt', () => {
    const S = 256;
    const [c, ctx] = canvas(S);
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const v = 128 + (hash(x, y, 9) - 0.5) * 60 + (tileNoise(x / 32, y / 32, 8, 2) - 0.5) * 40;
        const i = (y * S + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return { bumpMap: tex(c, false, aniso, [3, 3]), roughnessMap: tex(c, false, aniso, [3, 3]) };
  });
}

/* ------------------------------------------------------------------ */
/* VOLCANO: charred rock + magma crack emissive                        */
/* ------------------------------------------------------------------ */
function voronoiCracks(S: number, seeds: number, seed: number, width: number) {
  const r = rng(seed);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < seeds; i++) pts.push([r() * S, r() * S]);
  const out = new Float32Array(S * S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      let d1 = 1e9;
      let d2 = 1e9;
      for (const [px, py] of pts) {
        // tile-wrapped distance
        let dx = Math.abs(x - px);
        let dy = Math.abs(y - py);
        if (dx > S / 2) dx = S - dx;
        if (dy > S / 2) dy = S - dy;
        const d = dx * dx + dy * dy;
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) d2 = d;
      }
      const edge = Math.sqrt(d2) - Math.sqrt(d1);
      const jitter = (tileNoise(x / 16, y / 16, S / 16, seed + 5, 3) - 0.5) * width * 1.4;
      out[y * S + x] = Math.max(0, 1 - (edge + jitter) / width);
    }
  }
  return out;
}

export function magmaRock(aniso: number, variant = 0): KbTextureSet {
  return cached(`magma${variant}`, () => {
    const S = 256;
    const cracks = voronoiCracks(S, 9 + variant * 3, 101 + variant * 17, 5.5);
    const [mc, mctx] = canvas(S);
    const [ec, ectx] = canvas(S);
    const [bc, bctx] = canvas(S);
    const mi = mctx.createImageData(S, S);
    const ei = ectx.createImageData(S, S);
    const bi = bctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const n = tileNoise(x / 32, y / 32, 8, 40 + variant, 5);
        const k = cracks[y * S + x];
        const char = 18 + n * 38;
        // charred surface with ash speckles
        const ash = hash(x, y, 3) > 0.985 ? 50 : 0;
        mi.data[i] = char + ash + k * 40;
        mi.data[i + 1] = char * 0.82 + ash + k * 8;
        mi.data[i + 2] = char * 0.75 + ash;
        mi.data[i + 3] = 255;
        // emissive: bright core, hot falloff
        const core = Math.pow(k, 1.6);
        ei.data[i] = Math.min(255, core * 255 + k * 40);
        ei.data[i + 1] = Math.min(255, core * core * 190);
        ei.data[i + 2] = core * core * core * 60;
        ei.data[i + 3] = 255;
        const b = 140 + n * 90 - k * 130;
        bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = b;
        bi.data[i + 3] = 255;
      }
    mctx.putImageData(mi, 0, 0);
    ectx.putImageData(ei, 0, 0);
    bctx.putImageData(bi, 0, 0);
    return {
      map: tex(mc, true, aniso),
      emissiveMap: tex(ec, true, aniso),
      bumpMap: tex(bc, false, aniso),
    };
  });
}

/* ------------------------------------------------------------------ */
/* FOREST: weathered wood grain + moss                                 */
/* ------------------------------------------------------------------ */
export function weatheredWood(aniso: number): KbTextureSet {
  return cached('wood', () => {
    const W = 512;
    const H = 256;
    const [mc, mctx] = canvas(W, H);
    const [bc, bctx] = canvas(W, H);
    const mi = mctx.createImageData(W, H);
    const bi = bctx.createImageData(W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const warp = tileNoise(x / 128, y / 32, 4, 11, 3) * 14;
        const ring = Math.sin((y + warp) * 0.55 + tileNoise(x / 64, y / 64, 8, 12, 2) * 6);
        const grain = 0.5 + 0.5 * ring;
        const fine = hash(x >> 1, y, 4) * 0.25;
        // knots
        const kx = ((x - 140 + W) % W) - 0;
        const knot = Math.exp(-((kx * kx) / 300 + ((y - 120) * (y - 120)) / 90));
        const weather = tileNoise(x / 96, y / 48, 4, 19, 4); // grey sun-bleached patches
        let r = 92 + grain * 48 + fine * 30 - knot * 50;
        let g = 62 + grain * 32 + fine * 18 - knot * 38;
        let b = 38 + grain * 18 + fine * 10 - knot * 24;
        const grey = (r + g + b) / 3 + 8;
        const wmix = Math.max(0, weather - 0.48) * 1.6;
        r = r + (grey - r) * wmix;
        g = g + (grey - g) * wmix;
        b = b + (grey - b) * wmix;
        mi.data[i] = r;
        mi.data[i + 1] = g;
        mi.data[i + 2] = b;
        mi.data[i + 3] = 255;
        const bv = 110 + grain * 90 + fine * 60 - knot * 60;
        bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = bv;
        bi.data[i + 3] = 255;
      }
    mctx.putImageData(mi, 0, 0);
    bctx.putImageData(bi, 0, 0);
    // cracks / splits along grain
    mctx.strokeStyle = 'rgba(20,12,6,0.65)';
    bctx.strokeStyle = 'rgba(0,0,0,0.9)';
    const r = rng(8);
    for (let k = 0; k < 9; k++) {
      const y0 = r() * H;
      const x0 = r() * W;
      const len = 60 + r() * 140;
      for (const ctx of [mctx, bctx]) {
        ctx.lineWidth = 1 + r() * 1.5;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(x0 + len * 0.3, y0 + 2, x0 + len * 0.6, y0 - 2, x0 + len, y0 + 1);
        ctx.stroke();
      }
    }
    return {
      map: tex(mc, true, aniso, [1, 1]),
      bumpMap: tex(bc, false, aniso, [1, 1]),
    };
  });
}

export function mossTexture(aniso: number): KbTextureSet {
  return cached('moss', () => {
    const S = 256;
    const [c, ctx] = canvas(S);
    const [bc, bctx] = canvas(S);
    const img = ctx.createImageData(S, S);
    const bimg = bctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const n = tileNoise(x / 16, y / 16, 16, 61, 5);
        const fibre = hash(x, y, 2);
        img.data[i] = 40 + n * 50 + fibre * 20;
        img.data[i + 1] = 70 + n * 80 + fibre * 30;
        img.data[i + 2] = 22 + n * 20;
        img.data[i + 3] = 255;
        const b = 80 + n * 120 + fibre * 55;
        bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = b;
        bimg.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);
    return { map: tex(c, true, aniso, [2, 2]), bumpMap: tex(bc, false, aniso, [2, 2]) };
  });
}

/** Slate / weathered stone used for forest keycaps */
export function mossyStone(aniso: number): KbTextureSet {
  return cached('mstone', () => {
    const S = 256;
    const [c, ctx] = canvas(S);
    const img = ctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const n = tileNoise(x / 32, y / 32, 8, 71, 5);
        const v = 120 + (n - 0.5) * 150 + (hash(x, y, 5) - 0.5) * 30;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    return { bumpMap: tex(c, false, aniso, [2, 2]), roughnessMap: tex(c, false, aniso, [2, 2]) };
  });
}

/* ------------------------------------------------------------------ */
/* MOON: lunar regolith dust + titanium panelling                      */
/* ------------------------------------------------------------------ */
export function regolith(aniso: number): KbTextureSet {
  return cached('regolith', () => {
    const S = 256;
    const [mc, mctx] = canvas(S);
    const [bc, bctx] = canvas(S);
    const mi = mctx.createImageData(S, S);
    const bi = bctx.createImageData(S, S);
    const r = rng(42);
    const craters: Array<[number, number, number]> = [];
    for (let k = 0; k < 14; k++) craters.push([r() * S, r() * S, 3 + r() * 14]);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const n = tileNoise(x / 32, y / 32, 8, 91, 5);
        const speck = hash(x, y, 7);
        let crater = 0;
        for (const [cx, cy, cr] of craters) {
          let dx = Math.abs(x - cx);
          let dy = Math.abs(y - cy);
          if (dx > S / 2) dx = S - dx;
          if (dy > S / 2) dy = S - dy;
          const d = Math.sqrt(dx * dx + dy * dy) / cr;
          if (d < 1.25) crater += d < 1 ? -(1 - d) * 0.6 : (1.25 - d) * 1.2;
        }
        let v = 150 + (n - 0.5) * 70 + (speck > 0.96 ? 30 : speck < 0.03 ? -40 : 0) + crater * 40;
        v = Math.max(40, Math.min(235, v));
        mi.data[i] = v;
        mi.data[i + 1] = v;
        mi.data[i + 2] = v + 5;
        mi.data[i + 3] = 255;
        const b = 128 + (n - 0.5) * 80 + crater * 90 + (speck - 0.5) * 40;
        bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = b;
        bi.data[i + 3] = 255;
      }
    mctx.putImageData(mi, 0, 0);
    bctx.putImageData(bi, 0, 0);
    return { map: tex(mc, true, aniso, [2, 2]), bumpMap: tex(bc, false, aniso, [2, 2]) };
  });
}

export function titaniumPanels(aniso: number): KbTextureSet {
  return cached('titan', () => {
    const S = 512;
    const [bc, bctx] = canvas(S);
    const [rc, rctx] = canvas(S);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, S, S);
    rctx.fillStyle = '#5a5a5a';
    rctx.fillRect(0, 0, S, S);
    // micro-brush
    const r = rng(5);
    for (let k = 0; k < 1400; k++) {
      const y = r() * S;
      const x = r() * S;
      const l = 20 + r() * 80;
      bctx.strokeStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 255 : 0},0.05)`;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + l, y);
      bctx.stroke();
    }
    // panel seams
    bctx.strokeStyle = '#202020';
    rctx.strokeStyle = '#cfcfcf';
    bctx.lineWidth = rctx.lineWidth = 3;
    for (const p of [0, 170, 341]) {
      for (const ctx of [bctx, rctx]) {
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, S);
        ctx.stroke();
      }
    }
    for (const ctx of [bctx, rctx]) {
      ctx.beginPath();
      ctx.moveTo(0, 256);
      ctx.lineTo(S, 256);
      ctx.stroke();
    }
    // rivets
    bctx.fillStyle = '#e0e0e0';
    for (const px of [12, 158, 182, 329, 353, 500])
      for (const py of [12, 244, 268, 500]) {
        bctx.beginPath();
        bctx.arc(px, py, 4, 0, Math.PI * 2);
        bctx.fill();
      }
    return { bumpMap: tex(bc, false, aniso, [1.5, 1]), roughnessMap: tex(rc, false, aniso, [1.5, 1]) };
  });
}

/* ------------------------------------------------------------------ */
/* FACTORY: scratched steel + hazard stripes                           */
/* ------------------------------------------------------------------ */
export function scratchedSteel(aniso: number): KbTextureSet {
  return cached('steel', () => {
    const S = 512;
    const [mc, mctx] = canvas(S);
    const [rc, rctx] = canvas(S);
    const [bc, bctx] = canvas(S);
    const mi = mctx.createImageData(S, S);
    const ri = rctx.createImageData(S, S);
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4;
        const n = tileNoise(x / 64, y / 64, 8, 33, 5);
        const grime = Math.max(0, tileNoise(x / 64, y / 64, 8, 34, 4) - 0.55) * 2.2;
        const v = 150 + (n - 0.5) * 60 - grime * 70;
        mi.data[i] = v - grime * 10;
        mi.data[i + 1] = v - grime * 18;
        mi.data[i + 2] = v - grime * 28;
        mi.data[i + 3] = 255;
        const rv = 120 + (n - 0.5) * 60 + grime * 90;
        ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = rv;
        ri.data[i + 3] = 255;
      }
    mctx.putImageData(mi, 0, 0);
    rctx.putImageData(ri, 0, 0);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, S, S);
    const r = rng(19);
    for (let k = 0; k < 520; k++) {
      const x = r() * S;
      const y = r() * S;
      const a = r() * Math.PI;
      const l = 6 + r() * 70;
      const x2 = x + Math.cos(a) * l;
      const y2 = y + Math.sin(a) * l;
      mctx.strokeStyle = `rgba(230,232,236,${0.15 + r() * 0.35})`;
      mctx.lineWidth = 0.6 + r() * 0.8;
      mctx.beginPath();
      mctx.moveTo(x, y);
      mctx.lineTo(x2, y2);
      mctx.stroke();
      rctx.strokeStyle = 'rgba(40,40,40,0.5)';
      rctx.beginPath();
      rctx.moveTo(x, y);
      rctx.lineTo(x2, y2);
      rctx.stroke();
      bctx.strokeStyle = 'rgba(0,0,0,0.6)';
      bctx.lineWidth = 0.8;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x2, y2);
      bctx.stroke();
    }
    // dents
    for (let k = 0; k < 18; k++) {
      const g = bctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      const x = r() * S;
      const y = r() * S;
      const rad = 4 + r() * 10;
      g.addColorStop(0, 'rgba(0,0,0,0.5)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.save();
      bctx.translate(x, y);
      bctx.scale(rad, rad);
      bctx.fillStyle = g;
      bctx.beginPath();
      bctx.arc(0, 0, 1, 0, Math.PI * 2);
      bctx.fill();
      bctx.restore();
    }
    return {
      map: tex(mc, true, aniso, [1, 1]),
      roughnessMap: tex(rc, false, aniso, [1, 1]),
      bumpMap: tex(bc, false, aniso, [1, 1]),
    };
  });
}

export function hazardStripes(aniso: number): KbTextureSet {
  return cached('hazard', () => {
    const W = 512;
    const H = 128;
    const [c, ctx] = canvas(W, H);
    ctx.fillStyle = '#f2b705';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#141414';
    const stripe = 64;
    for (let x = -H; x < W + H; x += stripe * 2) {
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.lineTo(x + stripe, H);
      ctx.lineTo(x + stripe + H, 0);
      ctx.lineTo(x + H, 0);
      ctx.closePath();
      ctx.fill();
    }
    // wear: chipped paint revealing steel
    const r = rng(3);
    for (let k = 0; k < 260; k++) {
      ctx.fillStyle = `rgba(120,118,112,${0.35 + r() * 0.5})`;
      const x = r() * W;
      const y = r() * H;
      ctx.beginPath();
      ctx.ellipse(x, y, 1 + r() * 5, 0.5 + r() * 2.5, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let k = 0; k < 60; k++) {
      ctx.strokeStyle = 'rgba(200,200,200,0.35)';
      ctx.lineWidth = 0.7;
      const x = r() * W;
      const y = r() * H;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 12);
      ctx.stroke();
    }
    return { map: tex(c, true, aniso, [1, 1]) };
  });
}

/* ------------------------------------------------------------------ */
/* Shared: soft round sprite (dust / steam / glow)                     */
/* ------------------------------------------------------------------ */
export function softSprite(): THREE.CanvasTexture {
  return cached('sprite', () => {
    const [c, ctx] = canvas(64);
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  });
}

/* ------------------------------------------------------------------ */
/* Keycap legends (white glyph on transparent; tinted by material)     */
/* ------------------------------------------------------------------ */
export function legendTexture(
  label: string,
  font: string,
  aspect: number,
  aniso: number,
  boxed = false,
): THREE.CanvasTexture {
  const key = `legend|${label}|${font}|${aspect}|${boxed}`;
  return cached(key, () => {
    const h = 128;
    const w = Math.max(128, Math.round(128 * aspect));
    const [c, ctx] = canvas(w, h);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const isWord = label.length > 1;
    if (boxed && label) {
      const bw = isWord ? 132 : 96;
      const bh = 86;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect((w - bw) / 2, (h - bh) / 2, bw, bh, 14);
      ctx.stroke();
      ctx.font = font.replace('{size}', isWord ? '42' : '54');
    } else {
      ctx.font = font.replace('{size}', isWord ? '30' : '66');
    }
    ctx.fillText(label, w / 2, h / 2 + 3);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    t.needsUpdate = true;
    return t;
  });
}

/** Thin crack overlay used on cracked caps' legends */
export function crackOverlay(aniso: number, seed: number): THREE.CanvasTexture {
  return cached(`crack${seed}`, () => {
    const [c, ctx] = canvas(256);
    const r = rng(seed * 31 + 7);
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    const branch = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      if (depth <= 0 || len < 6) return;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x, y);
      let cx = x;
      let cy = y;
      const steps = 5;
      for (let s = 0; s < steps; s++) {
        a += (r() - 0.5) * 0.7;
        cx += Math.cos(a) * (len / steps);
        cy += Math.sin(a) * (len / steps);
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
      branch(cx, cy, a + 0.6, len * 0.6, w * 0.7, depth - 1);
      branch(cx, cy, a - 0.5, len * 0.55, w * 0.6, depth - 1);
    };
    branch(20 + r() * 40, 30 + r() * 60, 0.5 + r() * 0.4, 150, 5, 4);
    branch(230, 220, 3.6, 90, 3.5, 3);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = aniso;
    t.needsUpdate = true;
    return t;
  });
}
