import test from 'node:test';
import assert from 'node:assert/strict';
import { createLetterExtrudeGeometry } from './glyphShapes';
import { fractureGeometry } from './meshFracture';

test('fractureGeometry splits extruded letter into multiple valid 3D shards', () => {
  for (const ch of ['A', 'B', 'C', 'O', 'R', 'S', 'Z']) {
    const { geometry } = createLetterExtrudeGeometry(ch, 2.4);
    const shards = fractureGeometry(geometry);
    assert.ok(shards.length >= 4 && shards.length <= 8, `${ch} produced ${shards.length} shards`);

    for (const shard of shards) {
      const pos = shard.geometry.getAttribute('position');
      assert.ok(pos.count >= 6);
      assert.ok(Number.isFinite(shard.centroid.x));
      assert.ok(Number.isFinite(shard.centroid.y));
      assert.ok(Number.isFinite(shard.centroid.z));
      shard.geometry.dispose();
    }
    geometry.dispose();
  }
});
