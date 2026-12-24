import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { localDate, validDate, dayOffset, validMeasurements, validStrength, upsertMeasurement, pointsFor, demoProgress, readProgress, saveProgress, storageKey, emptyProgress } from '../src/progress-data.ts';

const today='2026-12-24';
const store=new Map();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>store.get(key)??null,setItem:(key,value)=>store.set(key,value)}});
beforeEach(()=>store.clear());
test('date validation rejects future or impossible days and supports calendar rollover',()=>{
  assert.equal(validDate('2026-02-29',today),false);
  assert.equal(validDate('2024-02-29',today),true);
  assert.equal(validDate('2026-12-25',today),false);
  assert.equal(dayOffset(-24,today),'2026-11-30');
});
test('measurements support partial records; reject empty, nonfinite or invalid values',()=>{
  assert.equal(validMeasurements({weight:78.5}),true);
  assert.equal(validMeasurements({}),false);
  assert.equal(validMeasurements({weight:NaN}),false);
  assert.equal(validMeasurements({arm:0}),false);
  assert.equal(validMeasurements({unknown:100}),false);
  assert.equal(validStrength(0,8),true);
  assert.equal(validStrength(20,1.5),false);
  assert.equal(validStrength(-2,8),false);
});
test('same-day updates merge values without destroying previous metrics',()=>{
  const rows=upsertMeasurement([{date:'2026-12-24',values:{weight:78,arm:32}}],{date:'2026-12-24',values:{arm:33}});
  assert.deepEqual(rows,[{date:'2026-12-24',values:{weight:78,arm:33}}]);
});
test('chart uses real recorded days in chronological order and correctly filters range and exercise',()=>{
  const data={measurements:[{date:'2026-12-24',values:{weight:80}},{date:'2026-10-24',values:{weight:78}},{date:'2026-12-23',values:{waist:82}}],strength:[{date:'2026-12-24',exerciseId:'bench',load:50},{date:'2026-12-24',exerciseId:'bench',load:60},{date:'2026-12-24',exerciseId:'squat',load:100}]};
  assert.deepEqual(pointsFor(data,'weight','',30,today),[{date:'2026-12-24',value:80}]);
  assert.deepEqual(pointsFor(data,'weight','',0,today),[{date:'2026-10-24',value:78},{date:'2026-12-24',value:80}]);
  assert.deepEqual(pointsFor(data,'strength','bench',30,today),[{date:'2026-12-24',value:60}]);
});
test('saved records are isolated by member; real-member records start empty',()=>{
  assert.deepEqual(readProgress('member-a'),emptyProgress());
  const progress={measurements:[{date:localDate(),values:{weight:77}}],strength:[]};
  saveProgress('member-a',progress);
  assert.deepEqual(readProgress('member-a'),progress);
  assert.deepEqual(readProgress('member-b'),emptyProgress());
  assert.equal(demoProgress('sample-1',today).measurements.length,6);
  assert.ok(readProgress('sample-preview').measurements.length);
});
test('malformed storage safely returns an empty progress history',()=>{
  store.set(storageKey('member-b'),'not JSON');
  assert.deepEqual(readProgress('member-b'),emptyProgress());
});
