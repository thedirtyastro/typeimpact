import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGlyphShapes, createLetterExtrudeGeometry } from './glyphShapes';

test('all A-Z and 0-9 glyphs generate valid extruded BufferGeometries without NaNs', () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'.split('');
  for (const ch of chars) {
    const def = buildGlyphShapes(ch);
    assert.ok(def.shapes.length >= 1, `${ch} has at least 1 shape`);
    assert.ok(def.width > 0.2 && def.width <= 1.0, `${ch} width in bounds`);

    const { geometry, width } = createLetterExtrudeGeometry(ch, 3.15);
    const pos = geometry.getAttribute('position');
    assert.ok(pos && pos.count > 12, `${ch} has vertices`);
    assert.ok(width > 0.5, `${ch} scaled width positive`);

    for (let i = 0; i < pos.count; i++) {
      assert.ok(Number.isFinite(pos.getX(i)), `${ch} X finite`);
      assert.ok(Number.isFinite(pos.getY(i)), `${ch} Y finite`);
      assert.ok(Number.isFinite(pos.getZ(i)), `${ch} Z finite`);
    }
    geometry.dispose();
  }
});
