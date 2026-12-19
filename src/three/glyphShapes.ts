import * as THREE from 'three';

export interface GlyphDefinition {
  shapes: THREE.Shape[];
  width: number;
}

const S = 0.235; // Bold geometric stroke thickness (normalized to height 1.0)

function createHole(pts: Array<[number, number]>): THREE.Path {
  const path = new THREE.Path();
  path.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    path.lineTo(pts[i][0], pts[i][1]);
  }
  path.closePath();
  return path;
}

function createPolygonShape(pts: Array<[number, number]>): THREE.Shape {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  return shape;
}

function makeCircleArcPoints(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAngle: number,
  endAngle: number,
  segments = 16,
): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = startAngle + (endAngle - startAngle) * t;
    pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return pts;
}

export function buildGlyphShapes(char: string): GlyphDefinition {
  const ch = char.toUpperCase();

  switch (ch) {
    case 'A': {
      const w = 0.78;
      const shape = createPolygonShape([
        [0, 0],
        [0.23, 0],
        [0.28, 0.2],
        [0.5, 0.2],
        [0.55, 0],
        [w, 0],
        [0.52, 1],
        [0.26, 1],
      ]);
      // Inner triangle hole (clockwise)
      shape.holes.push(
        createHole([
          [0.32, 0.39],
          [0.39, 0.72],
          [0.46, 0.39],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    case 'B': {
      const w = 0.72;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(0.45, 0);
      shape.bezierCurveTo(0.66, 0, w, 0.11, w, 0.27);
      shape.bezierCurveTo(w, 0.39, 0.65, 0.48, 0.56, 0.51);
      shape.bezierCurveTo(0.64, 0.54, 0.7, 0.62, 0.7, 0.74);
      shape.bezierCurveTo(0.7, 0.9, 0.63, 1, 0.43, 1);
      shape.lineTo(0, 1);
      shape.closePath();

      shape.holes.push(
        createHole([
          [0.22, 0.6],
          [0.22, 0.82],
          [0.41, 0.82],
          [0.47, 0.77],
          [0.47, 0.65],
          [0.41, 0.6],
        ]),
      );
      shape.holes.push(
        createHole([
          [0.22, 0.18],
          [0.22, 0.42],
          [0.43, 0.42],
          [0.49, 0.36],
          [0.49, 0.24],
          [0.43, 0.18],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    case 'C': {
      const w = 0.72;
      const cx = 0.39;
      const cy = 0.5;
      const outerRx = 0.39;
      const outerRy = 0.51;
      const innerRx = 0.17;
      const innerRy = 0.29;
      const startA = 0.52;
      const endA = Math.PI * 2 - 0.52;
      const outer = makeCircleArcPoints(cx, cy, outerRx, outerRy, startA, endA, 22);
      const inner = makeCircleArcPoints(cx, cy, innerRx, innerRy, endA, startA, 18);
      return { shapes: [createPolygonShape([...outer, ...inner])], width: w };
    }

    case 'D': {
      const w = 0.74;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(0.34, 0);
      shape.bezierCurveTo(0.62, 0, w, 0.18, w, 0.5);
      shape.bezierCurveTo(w, 0.82, 0.62, 1, 0.34, 1);
      shape.lineTo(0, 1);
      shape.closePath();

      const hole = new THREE.Path();
      hole.moveTo(0.22, 0.2);
      hole.lineTo(0.22, 0.8);
      hole.lineTo(0.34, 0.8);
      hole.bezierCurveTo(0.47, 0.8, 0.52, 0.68, 0.52, 0.5);
      hole.bezierCurveTo(0.52, 0.32, 0.47, 0.2, 0.34, 0.2);
      hole.closePath();
      shape.holes.push(hole);
      return { shapes: [shape], width: w };
    }

    case 'E': {
      const w = 0.64;
      const shape = createPolygonShape([
        [0, 0],
        [w, 0],
        [w, 0.2],
        [S, 0.2],
        [S, 0.41],
        [w - 0.06, 0.41],
        [w - 0.06, 0.6],
        [S, 0.6],
        [S, 0.8],
        [w, 0.8],
        [w, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'F': {
      const w = 0.62;
      const shape = createPolygonShape([
        [0, 0],
        [S, 0],
        [S, 0.41],
        [w - 0.06, 0.41],
        [w - 0.06, 0.6],
        [S, 0.6],
        [S, 0.8],
        [w, 0.8],
        [w, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'G': {
      const w = 0.76;
      const cx = 0.39;
      const cy = 0.5;
      const outer = makeCircleArcPoints(cx, cy, 0.39, 0.51, 0.52, Math.PI * 2 - 0.08, 22);
      const inner = makeCircleArcPoints(cx, cy, 0.17, 0.29, Math.PI * 2 - 0.32, 0.52, 18);
      const pts: Array<[number, number]> = [
        ...outer,
        [w - 0.02, 0.42],
        [w - 0.02, 0.55],
        [0.42, 0.55],
        [0.42, 0.37],
        [0.56, 0.37],
        ...inner,
      ];
      return { shapes: [createPolygonShape(pts)], width: w };
    }

    case 'H': {
      const w = 0.72;
      const shape = createPolygonShape([
        [0, 0],
        [S, 0],
        [S, 0.4],
        [w - S, 0.4],
        [w - S, 0],
        [w, 0],
        [w, 1],
        [w - S, 1],
        [w - S, 0.61],
        [S, 0.61],
        [S, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'I': {
      const w = 0.26;
      return {
        shapes: [
          createPolygonShape([
            [0, 0],
            [w, 0],
            [w, 1],
            [0, 1],
          ]),
        ],
        width: w,
      };
    }

    case 'J': {
      const w = 0.56;
      const shape = new THREE.Shape();
      shape.moveTo(0.02, 0.28);
      shape.lineTo(0.22, 0.28);
      shape.bezierCurveTo(0.22, 0.19, 0.25, 0.17, 0.29, 0.17);
      shape.bezierCurveTo(0.34, 0.17, 0.35, 0.21, 0.35, 0.3);
      shape.lineTo(0.35, 1);
      shape.lineTo(w, 1);
      shape.lineTo(w, 0.3);
      shape.bezierCurveTo(w, 0.08, 0.45, -0.01, 0.28, -0.01);
      shape.bezierCurveTo(0.1, -0.01, 0.02, 0.1, 0.02, 0.28);
      shape.closePath();
      return { shapes: [shape], width: w };
    }

    case 'K': {
      const w = 0.74;
      const shape = createPolygonShape([
        [0, 0],
        [S, 0],
        [S, 0.36],
        [0.32, 0.46],
        [0.49, 0],
        [w, 0],
        [0.46, 0.57],
        [0.72, 1],
        [0.46, 1],
        [S, 0.62],
        [S, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'L': {
      const w = 0.6;
      const shape = createPolygonShape([
        [0, 0],
        [w, 0],
        [w, 0.21],
        [S, 0.21],
        [S, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'M': {
      const w = 0.88;
      const shape = createPolygonShape([
        [0, 0],
        [0.21, 0],
        [0.21, 0.62],
        [0.36, 0.14],
        [0.52, 0.14],
        [0.67, 0.62],
        [0.67, 0],
        [w, 0],
        [w, 1],
        [0.58, 1],
        [0.44, 0.46],
        [0.3, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'N': {
      const w = 0.74;
      const shape = createPolygonShape([
        [0, 0],
        [0.22, 0],
        [0.22, 0.62],
        [0.52, 0],
        [w, 0],
        [w, 1],
        [w - 0.22, 1],
        [w - 0.22, 0.38],
        [0.22, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'O': {
      const w = 0.8;
      const cx = 0.4;
      const cy = 0.5;
      const outer = makeCircleArcPoints(cx, cy, 0.4, 0.51, 0, Math.PI * 2, 28);
      const shape = createPolygonShape(outer);
      const inner = makeCircleArcPoints(cx, cy, 0.17, 0.3, Math.PI * 2, 0, 24);
      shape.holes.push(createHole(inner));
      return { shapes: [shape], width: w };
    }

    case 'P': {
      const w = 0.7;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(S, 0);
      shape.lineTo(S, 0.36);
      shape.lineTo(0.42, 0.36);
      shape.bezierCurveTo(0.62, 0.36, w, 0.48, w, 0.68);
      shape.bezierCurveTo(w, 0.88, 0.62, 1, 0.42, 1);
      shape.lineTo(0, 1);
      shape.closePath();

      shape.holes.push(
        createHole([
          [S, 0.56],
          [S, 0.8],
          [0.39, 0.8],
          [0.46, 0.74],
          [0.46, 0.62],
          [0.39, 0.56],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    case 'Q': {
      const w = 0.82;
      const cx = 0.4;
      const cy = 0.5;
      const outer = makeCircleArcPoints(cx, cy, 0.4, 0.51, 0, Math.PI * 2, 28);
      const oShape = createPolygonShape(outer);
      const inner = makeCircleArcPoints(cx, cy, 0.17, 0.3, Math.PI * 2, 0, 24);
      oShape.holes.push(createHole(inner));

      const tail = createPolygonShape([
        [0.45, 0.22],
        [0.64, -0.06],
        [0.82, 0.04],
        [0.62, 0.3],
      ]);
      return { shapes: [oShape, tail], width: w };
    }

    case 'R': {
      const w = 0.74;
      const shape = new THREE.Shape();
      shape.moveTo(0, 0);
      shape.lineTo(S, 0);
      shape.lineTo(S, 0.39);
      shape.lineTo(0.34, 0.39);
      shape.lineTo(0.49, 0);
      shape.lineTo(w, 0);
      shape.lineTo(0.54, 0.45);
      shape.bezierCurveTo(0.66, 0.51, 0.72, 0.6, 0.72, 0.73);
      shape.bezierCurveTo(0.72, 0.9, 0.6, 1, 0.41, 1);
      shape.lineTo(0, 1);
      shape.closePath();

      shape.holes.push(
        createHole([
          [S, 0.58],
          [S, 0.8],
          [0.39, 0.8],
          [0.47, 0.75],
          [0.47, 0.63],
          [0.39, 0.58],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    case 'S': {
      const w = 0.68;
      const shape = new THREE.Shape();
      shape.moveTo(0.03, 0.29);
      shape.lineTo(0.24, 0.29);
      shape.bezierCurveTo(0.25, 0.2, 0.3, 0.17, 0.36, 0.17);
      shape.bezierCurveTo(0.43, 0.17, 0.46, 0.21, 0.46, 0.27);
      shape.bezierCurveTo(0.46, 0.34, 0.38, 0.37, 0.27, 0.41);
      shape.bezierCurveTo(0.11, 0.47, 0.04, 0.56, 0.04, 0.72);
      shape.bezierCurveTo(0.04, 0.9, 0.16, 1.01, 0.35, 1.01);
      shape.bezierCurveTo(0.54, 1.01, 0.66, 0.9, 0.66, 0.71);
      shape.lineTo(0.45, 0.71);
      shape.bezierCurveTo(0.44, 0.79, 0.4, 0.82, 0.34, 0.82);
      shape.bezierCurveTo(0.28, 0.82, 0.25, 0.79, 0.25, 0.73);
      shape.bezierCurveTo(0.25, 0.66, 0.32, 0.63, 0.43, 0.59);
      shape.bezierCurveTo(0.59, 0.53, 0.68, 0.44, 0.68, 0.27);
      shape.bezierCurveTo(0.68, 0.08, 0.55, -0.01, 0.35, -0.01);
      shape.bezierCurveTo(0.14, -0.01, 0.03, 0.1, 0.03, 0.29);
      shape.closePath();
      return { shapes: [shape], width: w };
    }

    case 'T': {
      const w = 0.68;
      const mid = w / 2;
      const halfS = S / 2;
      const shape = createPolygonShape([
        [mid - halfS, 0],
        [mid + halfS, 0],
        [mid + halfS, 0.8],
        [w, 0.8],
        [w, 1],
        [0, 1],
        [0, 0.8],
        [mid - halfS, 0.8],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'U': {
      const w = 0.72;
      const shape = new THREE.Shape();
      shape.moveTo(0, 1);
      shape.lineTo(S, 1);
      shape.lineTo(S, 0.34);
      shape.bezierCurveTo(S, 0.22, 0.29, 0.18, 0.36, 0.18);
      shape.bezierCurveTo(0.43, 0.18, w - S, 0.22, w - S, 0.34);
      shape.lineTo(w - S, 1);
      shape.lineTo(w, 1);
      shape.lineTo(w, 0.34);
      shape.bezierCurveTo(w, 0.08, 0.58, -0.01, 0.36, -0.01);
      shape.bezierCurveTo(0.14, -0.01, 0, 0.08, 0, 0.34);
      shape.closePath();
      return { shapes: [shape], width: w };
    }

    case 'V': {
      const w = 0.74;
      const shape = createPolygonShape([
        [0.25, 0],
        [0.49, 0],
        [w, 1],
        [0.5, 1],
        [0.37, 0.32],
        [0.24, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'W': {
      const w = 0.96;
      const shape = createPolygonShape([
        [0.16, 0],
        [0.35, 0],
        [0.48, 0.56],
        [0.61, 0],
        [0.8, 0],
        [w, 1],
        [0.75, 1],
        [0.66, 0.34],
        [0.56, 1],
        [0.4, 1],
        [0.3, 0.34],
        [0.21, 1],
        [0, 1],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'X': {
      const w = 0.74;
      const shape = createPolygonShape([
        [0, 0],
        [0.25, 0],
        [0.37, 0.31],
        [0.49, 0],
        [w, 0],
        [0.51, 0.5],
        [w, 1],
        [0.49, 1],
        [0.37, 0.69],
        [0.25, 1],
        [0, 1],
        [0.23, 0.5],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'Y': {
      const w = 0.72;
      const mid = w / 2;
      const halfS = S / 2;
      const shape = createPolygonShape([
        [mid - halfS, 0],
        [mid + halfS, 0],
        [mid + halfS, 0.42],
        [w, 1],
        [w - 0.24, 1],
        [mid, 0.63],
        [0.24, 1],
        [0, 1],
        [mid - halfS, 0.42],
      ]);
      return { shapes: [shape], width: w };
    }

    case 'Z': {
      const w = 0.68;
      const shape = createPolygonShape([
        [0, 0],
        [w, 0],
        [w, 0.21],
        [0.28, 0.21],
        [w, 0.8],
        [w, 1],
        [0.02, 1],
        [0.02, 0.79],
        [0.4, 0.79],
        [0, 0.19],
      ]);
      return { shapes: [shape], width: w };
    }

    case '0': {
      const w = 0.74;
      const cx = 0.37;
      const cy = 0.5;
      const outer = makeCircleArcPoints(cx, cy, 0.37, 0.51, 0, Math.PI * 2, 26);
      const shape = createPolygonShape(outer);
      const inner = makeCircleArcPoints(cx, cy, 0.16, 0.3, Math.PI * 2, 0, 22);
      shape.holes.push(createHole(inner));
      return { shapes: [shape], width: w };
    }

    case '1': {
      const w = 0.48;
      return {
        shapes: [
          createPolygonShape([
            [0.14, 0],
            [0.39, 0],
            [0.39, 1],
            [0.18, 1],
            [0.02, 0.78],
            [0.02, 0.59],
            [0.14, 0.69],
          ]),
        ],
        width: w,
      };
    }

    case '2': {
      const w = 0.68;
      return {
        shapes: [
          createPolygonShape([
            [0.02, 0],
            [w, 0],
            [w, 0.2],
            [0.3, 0.2],
            [0.64, 0.56],
            [0.66, 0.76],
            [0.54, 0.99],
            [0.18, 0.99],
            [0.03, 0.78],
            [0.03, 0.64],
            [0.24, 0.64],
            [0.26, 0.8],
            [0.42, 0.8],
            [0.44, 0.64],
            [0.02, 0.18],
          ]),
        ],
        width: w,
      };
    }

    case '3': {
      const w = 0.68;
      return {
        shapes: [
          createPolygonShape([
            [0.04, 0.26],
            [0.25, 0.26],
            [0.27, 0.19],
            [0.44, 0.19],
            [0.47, 0.36],
            [0.31, 0.43],
            [0.28, 0.61],
            [0.45, 0.67],
            [0.44, 0.81],
            [0.26, 0.81],
            [0.24, 0.74],
            [0.05, 0.74],
            [0.05, 0.9],
            [0.2, 1.0],
            [0.52, 1.0],
            [0.66, 0.84],
            [0.66, 0.62],
            [0.54, 0.52],
            [0.68, 0.4],
            [0.68, 0.16],
            [0.52, 0.0],
            [0.18, 0.0],
            [0.04, 0.14],
          ]),
        ],
        width: w,
      };
    }

    case '4': {
      const w = 0.72;
      const shape = createPolygonShape([
        [0.4, 0],
        [0.62, 0],
        [0.62, 0.22],
        [w, 0.22],
        [w, 0.42],
        [0.62, 0.42],
        [0.62, 1],
        [0.36, 1],
        [0, 0.42],
        [0, 0.22],
        [0.4, 0.22],
      ]);
      shape.holes.push(
        createHole([
          [0.22, 0.42],
          [0.4, 0.7],
          [0.4, 0.42],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    case '5': {
      const w = 0.68;
      return {
        shapes: [
          createPolygonShape([
            [0.03, 0.24],
            [0.24, 0.24],
            [0.27, 0.18],
            [0.43, 0.18],
            [0.46, 0.4],
            [0.32, 0.46],
            [0.06, 0.46],
            [0.08, 1],
            [0.64, 1],
            [0.64, 0.8],
            [0.27, 0.8],
            [0.26, 0.64],
            [0.52, 0.64],
            [0.68, 0.48],
            [0.68, 0.16],
            [0.52, 0],
            [0.18, 0],
            [0.03, 0.14],
          ]),
        ],
        width: w,
      };
    }

    case '6': {
      const w = 0.7;
      const shape = createPolygonShape([
        [0.14, 0],
        [0.56, 0],
        [0.7, 0.18],
        [0.7, 0.48],
        [0.54, 0.62],
        [0.24, 0.62],
        [0.24, 0.79],
        [0.62, 0.79],
        [0.62, 1],
        [0.16, 1],
        [0.02, 0.82],
        [0.02, 0.18],
      ]);
      shape.holes.push(
        createHole([
          [0.24, 0.19],
          [0.24, 0.43],
          [0.47, 0.43],
          [0.47, 0.19],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    case '7': {
      const w = 0.66;
      return {
        shapes: [
          createPolygonShape([
            [0.14, 0],
            [0.38, 0],
            [0.66, 0.82],
            [0.66, 1],
            [0.02, 1],
            [0.02, 0.79],
            [0.41, 0.79],
          ]),
        ],
        width: w,
      };
    }

    case '8': {
      const w = 0.7;
      const shape = createPolygonShape([
        [0.14, 0],
        [0.56, 0],
        [0.7, 0.16],
        [0.7, 0.42],
        [0.58, 0.51],
        [0.68, 0.62],
        [0.68, 0.86],
        [0.54, 1],
        [0.16, 1],
        [0.02, 0.86],
        [0.02, 0.62],
        [0.12, 0.51],
        [0.0, 0.42],
        [0.0, 0.16],
      ]);
      shape.holes.push(
        createHole([
          [0.23, 0.6],
          [0.23, 0.81],
          [0.47, 0.81],
          [0.47, 0.6],
        ]),
      );
      shape.holes.push(
        createHole([
          [0.22, 0.19],
          [0.22, 0.41],
          [0.48, 0.41],
          [0.48, 0.19],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    case '9': {
      const w = 0.7;
      const shape = createPolygonShape([
        [0.08, 0],
        [0.54, 0],
        [0.68, 0.18],
        [0.68, 0.82],
        [0.54, 1],
        [0.14, 1],
        [0, 0.82],
        [0, 0.52],
        [0.16, 0.38],
        [0.46, 0.38],
        [0.46, 0.2],
        [0.08, 0.2],
      ]);
      shape.holes.push(
        createHole([
          [0.23, 0.57],
          [0.23, 0.81],
          [0.46, 0.81],
          [0.46, 0.57],
        ]),
      );
      return { shapes: [shape], width: w };
    }

    default: {
      const w = 0.6;
      return {
        shapes: [
          createPolygonShape([
            [0, 0],
            [w, 0],
            [w, 1],
            [0, 1],
          ]),
        ],
        width: w,
      };
    }
  }
}

export function createLetterExtrudeGeometry(
  char: string,
  scale = 3.15,
): { geometry: THREE.BufferGeometry; width: number } {
  const def = buildGlyphShapes(char);
  const geo = new THREE.ExtrudeGeometry(def.shapes, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 14,
  });

  geo.scale(scale, scale, scale);
  geo.computeBoundingBox();

  const bbox = geo.boundingBox!;
  const centerX = (bbox.min.x + bbox.max.x) / 2;
  // Pivot at horizontal center and ground y = 0 (accounting for bevelThickness)
  geo.translate(-centerX, -bbox.min.y, -0.35);
  geo.computeVertexNormals();
  geo.computeBoundingBox();

  return {
    geometry: geo,
    width: def.width * scale,
  };
}
