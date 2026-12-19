import * as THREE from 'three';

export interface FractureShard {
  geometry: THREE.BufferGeometry;
  centroid: THREE.Vector3;
}

interface TriData {
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  cx: number;
  cy: number;
  cz: number;
  nax: number;
  nay: number;
  naz: number;
  nbx: number;
  nby: number;
  nbz: number;
  ncx: number;
  ncy: number;
  ncz: number;
}

interface Plane {
  nx: number;
  ny: number;
  nz: number;
  d: number; // dot(n, p) - d >= 0 is front
}

function splitTrianglesByPlane(
  tris: TriData[],
  plane: Plane,
): { front: TriData[]; back: TriData[] } {
  const front: TriData[] = [];
  const back: TriData[] = [];
  const eps = 1e-5;

  const signedDist = (x: number, y: number, z: number) =>
    plane.nx * x + plane.ny * y + plane.nz * z - plane.d;

  for (const t of tris) {
    const da = signedDist(t.ax, t.ay, t.az);
    const db = signedDist(t.bx, t.by, t.bz);
    const dc = signedDist(t.cx, t.cy, t.cz);

    const aFront = da >= -eps;
    const bFront = db >= -eps;
    const cFront = dc >= -eps;

    if (aFront && bFront && cFront) {
      front.push(t);
      continue;
    }
    if (!aFront && !bFront && !cFront) {
      back.push(t);
      continue;
    }

    // Rotate vertices so v0 is the lone vertex on its side
    const verts = [
      { x: t.ax, y: t.ay, z: t.az, nx: t.nax, ny: t.nay, nz: t.naz, d: da, f: da >= 0 },
      { x: t.bx, y: t.by, z: t.bz, nx: t.nbx, ny: t.nby, nz: t.nbz, d: db, f: db >= 0 },
      { x: t.cx, y: t.cy, z: t.cz, nx: t.ncx, ny: t.ncy, nz: t.ncz, d: dc, f: dc >= 0 },
    ];

    let loneIdx = 0;
    if (verts[1].f !== verts[0].f && verts[1].f !== verts[2].f) loneIdx = 1;
    else if (verts[2].f !== verts[0].f && verts[2].f !== verts[1].f) loneIdx = 2;

    const v0 = verts[loneIdx];
    const v1 = verts[(loneIdx + 1) % 3];
    const v2 = verts[(loneIdx + 2) % 3];

    const interp = (p: typeof v0, q: typeof v0) => {
      const denom = p.d - q.d;
      const alpha = Math.abs(denom) < 1e-7 ? 0.5 : Math.max(0, Math.min(1, p.d / denom));
      const nx = p.nx + (q.nx - p.nx) * alpha;
      const ny = p.ny + (q.ny - p.ny) * alpha;
      const nz = p.nz + (q.nz - p.nz) * alpha;
      const nLen = Math.hypot(nx, ny, nz) || 1;
      return {
        x: p.x + (q.x - p.x) * alpha,
        y: p.y + (q.y - p.y) * alpha,
        z: p.z + (q.z - p.z) * alpha,
        nx: nx / nLen,
        ny: ny / nLen,
        nz: nz / nLen,
      };
    };

    const i01 = interp(v0, v1);
    const i02 = interp(v0, v2);

    const loneTri: TriData = {
      ax: v0.x, ay: v0.y, az: v0.z,
      bx: i01.x, by: i01.y, bz: i01.z,
      cx: i02.x, cy: i02.y, cz: i02.z,
      nax: v0.nx, nay: v0.ny, naz: v0.nz,
      nbx: i01.nx, nby: i01.ny, nbz: i01.nz,
      ncx: i02.nx, ncy: i02.ny, ncz: i02.nz,
    };

    const quadTri1: TriData = {
      ax: i01.x, ay: i01.y, az: i01.z,
      bx: v1.x, by: v1.y, bz: v1.z,
      cx: v2.x, cy: v2.y, cz: v2.z,
      nax: i01.nx, nay: i01.ny, naz: i01.nz,
      nbx: v1.nx, nby: v1.ny, nbz: v1.nz,
      ncx: v2.nx, ncy: v2.ny, ncz: v2.nz,
    };

    const quadTri2: TriData = {
      ax: i01.x, ay: i01.y, az: i01.z,
      bx: v2.x, by: v2.y, bz: v2.z,
      cx: i02.x, cy: i02.y, cz: i02.z,
      nax: i01.nx, nay: i01.ny, naz: i01.nz,
      nbx: v2.nx, nby: v2.ny, nbz: v2.nz,
      ncx: i02.nx, ncy: i02.ny, ncz: i02.nz,
    };

    if (v0.f) {
      front.push(loneTri);
      back.push(quadTri1, quadTri2);
    } else {
      back.push(loneTri);
      front.push(quadTri1, quadTri2);
    }
  }

  return { front, back };
}

function trianglesToBufferGeometry(tris: TriData[]): FractureShard | null {
  if (tris.length < 2) return null;

  let sx = 0;
  let sy = 0;
  let sz = 0;
  const vertCount = tris.length * 3;

  for (const t of tris) {
    sx += t.ax + t.bx + t.cx;
    sy += t.ay + t.by + t.cy;
    sz += t.az + t.bz + t.cz;
  }

  const cx = sx / vertCount;
  const cy = sy / vertCount;
  const cz = sz / vertCount;

  const positions = new Float32Array(vertCount * 3);
  const normals = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);

  for (let i = 0; i < tris.length; i++) {
    const t = tris[i];
    const base = i * 9;
    const uvBase = i * 6;
    positions[base] = t.ax - cx;
    positions[base + 1] = t.ay - cy;
    positions[base + 2] = t.az - cz;
    positions[base + 3] = t.bx - cx;
    positions[base + 4] = t.by - cy;
    positions[base + 5] = t.bz - cz;
    positions[base + 6] = t.cx - cx;
    positions[base + 7] = t.cy - cy;
    positions[base + 8] = t.cz - cz;

    normals[base] = t.nax;
    normals[base + 1] = t.nay;
    normals[base + 2] = t.naz;
    normals[base + 3] = t.nbx;
    normals[base + 4] = t.nby;
    normals[base + 5] = t.nbz;
    normals[base + 6] = t.ncx;
    normals[base + 7] = t.ncy;
    normals[base + 8] = t.ncz;

    uvs[uvBase] = (t.ax - cx) * 0.45 + t.az * 0.2 + 0.5;
    uvs[uvBase + 1] = (t.ay - cy) * 0.45 + 0.5;
    uvs[uvBase + 2] = (t.bx - cx) * 0.45 + t.bz * 0.2 + 0.5;
    uvs[uvBase + 3] = (t.by - cy) * 0.45 + 0.5;
    uvs[uvBase + 4] = (t.cx - cx) * 0.45 + t.cz * 0.2 + 0.5;
    uvs[uvBase + 5] = (t.cy - cy) * 0.45 + 0.5;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.computeBoundingSphere();

  return {
    geometry,
    centroid: new THREE.Vector3(cx, cy, cz),
  };
}

export function fractureGeometry(
  sourceGeometry: THREE.BufferGeometry,
): FractureShard[] {
  const nonIndexed = sourceGeometry.index
    ? sourceGeometry.toNonIndexed()
    : sourceGeometry;
  const posAttr = nonIndexed.getAttribute('position');
  const normAttr = nonIndexed.getAttribute('normal');

  nonIndexed.computeBoundingBox();
  const bbox = nonIndexed.boundingBox!;
  const center = new THREE.Vector3();
  bbox.getCenter(center);

  const initialTris: TriData[] = [];
  for (let i = 0; i < posAttr.count; i += 3) {
    initialTris.push({
      ax: posAttr.getX(i),
      ay: posAttr.getY(i),
      az: posAttr.getZ(i),
      bx: posAttr.getX(i + 1),
      by: posAttr.getY(i + 1),
      bz: posAttr.getZ(i + 1),
      cx: posAttr.getX(i + 2),
      cy: posAttr.getY(i + 2),
      cz: posAttr.getZ(i + 2),
      nax: normAttr ? normAttr.getX(i) : 0,
      nay: normAttr ? normAttr.getY(i) : 0,
      naz: normAttr ? normAttr.getZ(i) : 1,
      nbx: normAttr ? normAttr.getX(i + 1) : 0,
      nby: normAttr ? normAttr.getY(i + 1) : 0,
      nbz: normAttr ? normAttr.getZ(i + 1) : 1,
      ncx: normAttr ? normAttr.getX(i + 2) : 0,
      ncy: normAttr ? normAttr.getY(i + 2) : 0,
      ncz: normAttr ? normAttr.getZ(i + 2) : 1,
    });
  }

  // Three angled fracture planes near the letter's centroid yield 6-8 crisp chunks
  const rawNormals: Array<[number, number, number, number]> = [
    [0.92, 0.36, 0.14, 0.04],
    [-0.31, 0.94, 0.12, -0.05],
    [0.58, -0.76, 0.28, 0.08],
  ];

  let buckets: TriData[][] = [initialTris];

  for (const [rx, ry, rz, offset] of rawNormals) {
    const len = Math.hypot(rx, ry, rz);
    const nx = rx / len;
    const ny = ry / len;
    const nz = rz / len;
    const d = nx * center.x + ny * center.y + nz * center.z + offset;

    const nextBuckets: TriData[][] = [];
    for (const bucket of buckets) {
      const { front, back } = splitTrianglesByPlane(bucket, { nx, ny, nz, d });
      if (front.length > 0) nextBuckets.push(front);
      if (back.length > 0) nextBuckets.push(back);
    }
    buckets = nextBuckets;
  }

  const shards: FractureShard[] = [];
  for (const bucket of buckets) {
    const shard = trianglesToBufferGeometry(bucket);
    if (shard) shards.push(shard);
  }

  if (nonIndexed !== sourceGeometry) {
    nonIndexed.dispose();
  }

  return shards;
}
