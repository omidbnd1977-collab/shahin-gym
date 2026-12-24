import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { scrollProgress, frameAt, sheetTile, closestSharpFrame, nearbySheets, sheetDownloadOrder, FLIGHT_FRAMES, SHEET_COUNT } from '../src/hero-scroll.ts';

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

test('loading a new form retains or moves to a sharp frame, never a low-resolution preview', () => {
  assert.equal(closestSharpFrame(18, 11, [0]), 11);
  assert.equal(closestSharpFrame(30, 11, [0,1]), 23);
  assert.equal(closestSharpFrame(30, 23, [2]), 30);
  assert.equal(closestSharpFrame(5, 23, [1,2]), 12);
  assert.equal(closestSharpFrame(5, 12, [0]), 5);
  assert.equal(closestSharpFrame(80, 72, []),72);
  assert.equal(closestSharpFrame(0, 38, [0]),0);
});
test('mobile keeps a smaller decoded cache and downloads nearer frames first', () => {
  assert.deepEqual(nearbySheets(3,1,true),[3,4,2]);
  assert.deepEqual(nearbySheets(3,-1,false),[3,2,4,1]);
  assert.deepEqual(nearbySheets(0,-1,true),[0,1]);
  assert.deepEqual(nearbySheets(15,1,true),[15,14]);
  assert.deepEqual(sheetDownloadOrder([3,4,2],false),[3,4,2]);
  const order=sheetDownloadOrder([3,4,2],true); assert.deepEqual(order.slice(0,3),[3,4,2]); assert.equal(order.length,16);
});
test('portrait hero has phone-specific framing and safe sticky height', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const mobile = css.slice(css.indexOf('@media (max-width: 520px) and (orientation: portrait)'));
  assert.match(mobile,/height:\s*270svh/);
  assert.match(mobile,/height:\s*100svh/);
  assert.match(mobile,/object-fit:\s*contain/);
  assert.match(mobile,/env\(safe-area-inset-bottom\)/);
});
