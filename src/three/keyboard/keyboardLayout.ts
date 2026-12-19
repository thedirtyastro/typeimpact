/**
 * Pure keyboard layout data. Shared by every themed keyboard so key
 * positions, sizes and input mapping stay identical across themes.
 */

export interface KeySpec {
  id: string;
  label: string;
  typeChar?: string;
  row: number;
  widthU: number;
  keyW: number;
  keyD: number;
  xCenter: number;
  zCenter: number;
}

export const KEY_UNIT = 0.56;
export const KEY_GAP = 0.06;
export const KEY_PITCH_Z = 0.58;
const ROW_UNITS = 15;
export const ROW_TOTAL_W = ROW_UNITS * KEY_UNIT + (ROW_UNITS - 1) * KEY_GAP; // ~9.24
export const PLATE_D = 5 * KEY_PITCH_Z + 0.12;
export const CHASSIS_W = ROW_TOTAL_W + 0.48;
export const CHASSIS_D = 5 * KEY_PITCH_Z + 0.44;

/** Root transform: identical for every theme (preserves camera framing). */
export const KEYBOARD_ROOT_POS: [number, number, number] = [0, 0.36, 3.25];
export const KEYBOARD_ROOT_TILT = 0.14;

const MOD_IDS = new Set([
  'GRAVE', 'MINUS', 'EQUAL', 'BACKSPACE', 'TAB', 'LBRACKET', 'RBRACKET',
  'BACKSLASH', 'CAPS', 'SEMICOLON', 'QUOTE', 'ENTER', 'SHIFT', 'COMMA',
  'PERIOD', 'SLASH', 'RSHIFT', 'CTRL_L', 'ALT_L', 'CMD_L', 'CMD_R', 'ALT_R',
  'FN', 'CTRL_R',
]);

export function isModifier(id: string) {
  return MOD_IDS.has(id);
}

export function isAlphaNumeric(id: string) {
  return /^[A-Z0-9]$/.test(id);
}

let cachedLayout: KeySpec[] | null = null;

export function getKeyboardLayout(): KeySpec[] {
  if (cachedLayout) return cachedLayout;

  const rows: Array<{
    z: number;
    items: Array<{ id: string; label: string; w: number; flex?: boolean; typeChar?: string }>;
  }> = [
    {
      z: -2 * KEY_PITCH_Z,
      items: [
        { id: 'GRAVE', label: '`', w: 1 },
        ...'1234567890'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
        { id: 'MINUS', label: '-', w: 1 },
        { id: 'EQUAL', label: '=', w: 1 },
        { id: 'BACKSPACE', label: '⌫', w: 2, flex: true },
      ],
    },
    {
      z: -1 * KEY_PITCH_Z,
      items: [
        { id: 'TAB', label: 'TAB', w: 1.5 },
        ...'QWERTYUIOP'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
        { id: 'LBRACKET', label: '[', w: 1 },
        { id: 'RBRACKET', label: ']', w: 1 },
        { id: 'BACKSLASH', label: '\\', w: 1.5, flex: true },
      ],
    },
    {
      z: 0,
      items: [
        { id: 'CAPS', label: 'CAPS', w: 1.75 },
        ...'ASDFGHJKL'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
        { id: 'SEMICOLON', label: ';', w: 1 },
        { id: 'QUOTE', label: "'", w: 1 },
        { id: 'ENTER', label: 'ENTER', w: 2.25, flex: true },
      ],
    },
    {
      z: 1 * KEY_PITCH_Z,
      items: [
        { id: 'SHIFT', label: 'SHIFT', w: 2.25 },
        ...'ZXCVBNM'.split('').map((c) => ({ id: c, label: c, w: 1, typeChar: c })),
        { id: 'COMMA', label: ',', w: 1 },
        { id: 'PERIOD', label: '.', w: 1 },
        { id: 'SLASH', label: '/', w: 1 },
        { id: 'RSHIFT', label: 'SHIFT', w: 2.75, flex: true },
      ],
    },
    {
      z: 2 * KEY_PITCH_Z,
      items: [
        { id: 'CTRL_L', label: 'CTRL', w: 1.25 },
        { id: 'ALT_L', label: 'ALT', w: 1.25 },
        { id: 'CMD_L', label: 'CMD', w: 1.25 },
        { id: 'SPACE', label: '', w: 6.25, flex: true, typeChar: ' ' },
        { id: 'CMD_R', label: 'CMD', w: 1.25 },
        { id: 'ALT_R', label: 'ALT', w: 1.25 },
        { id: 'FN', label: 'FN', w: 1.25 },
        { id: 'CTRL_R', label: 'CTRL', w: 1.25 },
      ],
    },
  ];

  const specs: KeySpec[] = [];
  rows.forEach((rowDef, rowIdx) => {
    const count = rowDef.items.length;
    const nonFlexSumW = rowDef.items.reduce(
      (acc, item) => acc + (item.flex ? 0 : item.w * KEY_UNIT),
      0,
    );
    const totalGapsW = (count - 1) * KEY_GAP;
    const flexTargetW = Math.max(KEY_UNIT, ROW_TOTAL_W - nonFlexSumW - totalGapsW);
    let cursorX = -ROW_TOTAL_W / 2;
    for (const item of rowDef.items) {
      const keyW = item.flex ? flexTargetW : item.w * KEY_UNIT;
      const xCenter = cursorX + keyW / 2;
      cursorX += keyW + KEY_GAP;
      specs.push({
        id: item.id,
        label: item.label,
        typeChar: item.typeChar,
        row: rowIdx,
        widthU: keyW / KEY_UNIT,
        keyW,
        keyD: KEY_UNIT * 0.92,
        xCenter,
        zCenter: rowDef.z,
      });
    }
  });

  cachedLayout = specs;
  return specs;
}
