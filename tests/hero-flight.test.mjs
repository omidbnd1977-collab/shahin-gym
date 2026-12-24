import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flightProgress, flightFrame, flightTile, FLIGHT_FRAME_COUNT, FLIGHT_ATLAS_COUNT } from '../src/hero-flight.ts';

test('native scroll is clamped, nav offset is respected, and reverse scroll restores the first frame', () => {
  const p = top => flightProgress(top, 76, 1700, 620);
  assert.equal(p(76), 0);
  assert.equal(p(150), 0);
  assert.equal(p(76 - 540), .5);
  assert.equal(p(76 - 1080), 1);
  assert.equal(p(-2000), 1);
  assert.deepEqual([p(76), p(-464), p(-1004), p(-464), p(76)].map(flightFrame), [0, 28, 56, 28, 0]);
});
test('all frame tiles are in bounds, and the final sheet never selects padded frames', () => {
  assert.equal(FLIGHT_FRAME_COUNT, 57);
  assert.equal(FLIGHT_ATLAS_COUNT, 5);
  assert.deepEqual(flightTile(0), { atlas:0, x:0, y:0 });
  assert.deepEqual(flightTile(12), { atlas:1, x:0, y:0 });
  assert.deepEqual(flightTile(56), { atlas:4, x:0, y:1080 });
  assert.deepEqual(flightTile(999), flightTile(56));
  for(let i=0;i<FLIGHT_FRAME_COUNT;i++) { const {atlas,x,y}=flightTile(i); assert.ok(atlas<5 && x>=0 && x<3840 && y>=0 && y<1620); }
});
