import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scrollProgress, frameAt, sheetTile, previewTile, FLIGHT_FRAMES, SHEET_COUNT } from '../src/hero-scroll.ts';

test('original scene begins immediately, ends at native sticky release and reverses with scroll', () => {
  const p = y => scrollProgress(y, 76, 2434, 936);
  assert.equal(p(0),0);
  assert.ok(p(20)>0);
  assert.equal(p(787),.5);
  assert.equal(p(1574),1);
  assert.equal(p(2000),1);
  assert.deepEqual([0,787,1574,787,0].map(y=>frameAt(p(y))),[0,96,191,96,0]);
});
test('all 192 chronological frames map to valid, unpadded atlas tiles', () => {
  assert.equal(SHEET_COUNT,16);
  assert.equal(FLIGHT_FRAMES,192);
  assert.deepEqual(sheetTile(0),{sheet:0,x:0,y:0});
  assert.deepEqual(sheetTile(12),{sheet:1,x:0,y:0});
  assert.deepEqual(sheetTile(191),{sheet:15,x:2240,y:1890});
  assert.deepEqual(previewTile(191),{x:2240,y:1260});
  for(let i=0;i<FLIGHT_FRAMES;i++){ const {sheet,x,y}=sheetTile(i); assert.ok(sheet<16&&x<3360&&y<2520); }
});

// The sticky element must not become a non-scrollable scroll-chain blocker.
test('hero clips artwork without swallowing wheel or touch gestures', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const sticky = css.match(/\.eagle-sticky\s*\{([^}]*)\}/)?.[1];
  assert.ok(sticky);
  assert.match(sticky, /overflow:\s*clip\s*;/);
  assert.match(sticky, /overscroll-behavior:\s*auto\s*;/);
  assert.doesNotMatch(sticky, /overscroll-behavior(?:-y)?:\s*(?:none|contain)/);
});
