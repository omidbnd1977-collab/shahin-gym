import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { localDate, validDate, dayOffset, validMeasurements, validStrength, upsertMeasurement, pointsFor, demoProgress, readProgress, saveProgress, storageKey, emptyProgress, parseGoalAmount, validGoal, validGoalValue, validReviewDate, findGoal, makeGoal, upsertGoal, removeGoal, attachMissingBaselines, goalStatus } from '../src/progress-data.ts';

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

test('goal input supports Persian and Arabic decimal digits without accepting malformed numbers',()=>{
  assert.equal(parseGoalAmount(' ۷۸٫۵ '),78.5);
  assert.equal(parseGoalAmount('٤٢.٥'),42.5);
  assert.equal(parseGoalAmount('0'),0);
  assert.ok(Number.isNaN(parseGoalAmount('')));
  assert.ok(Number.isNaN(parseGoalAmount('80kg')));
  assert.ok(Number.isNaN(parseGoalAmount('1e3')));
});
test('goals validate metric, numeric value, exercise identity and review date',()=>{
  assert.equal(validGoal({metric:'weight',target:80,setOn:today,reviewDate:'2027-01-10'},today),true);
  assert.equal(validGoal({metric:'strength',target:40,setOn:today},today),false);
  assert.equal(validGoal({metric:'strength',exerciseId:'bench',target:40,setOn:today},today),true);
  assert.equal(validGoal({metric:'weight',target:-1,setOn:today},today),false);
  assert.equal(validGoal({metric:'unknown',target:80,setOn:today},today),false);
  assert.equal(validGoal({metric:'weight',target:80,setOn:today,reviewDate:'2026-12-01'},today),false);
  assert.equal(validGoal({metric:'weight',target:80,setOn:today,reviewDate:null},today),false);
  assert.equal(validGoalValue('weight',Infinity),false);
  assert.equal(validReviewDate('2027-02-29'),false);
});
test('each metric and exercise has its own target; editing and deleting goals preserves recorded data',()=>{
  const base={measurements:[{date:'2026-12-23',values:{weight:78}}],strength:[]};
  const weightGoal=makeGoal(base,'weight','',80,undefined,today);
  const bench=makeGoal(base,'strength','bench',60,undefined,today,'Bench');
  const squat=makeGoal(base,'strength','squat',100,undefined,today,'Squat');
  let data=upsertGoal(upsertGoal(upsertGoal(base,weightGoal),bench),squat);
  assert.equal(data.goals.length,3);
  assert.equal(findGoal(data,'strength','bench').target,60);
  assert.equal(findGoal(data,'strength','squat').target,100);
  assert.equal(findGoal(data,'weight','bench').target,80);
  data=upsertGoal(data,{...bench,target:65});
  assert.equal(data.goals.length,3);
  assert.equal(findGoal(data,'strength','bench').target,65);
  data=removeGoal(data,'strength','bench');
  assert.equal(findGoal(data,'strength','bench'),undefined);
  assert.equal(findGoal(data,'strength','squat').target,100);
  assert.deepEqual(data.measurements,base.measurements);
});
test('a change in target resets the baseline; changing only the review date does not',()=>{
  const base={measurements:[{date:'2026-12-23',values:{weight:78}}],strength:[]};
  const initial=makeGoal(base,'weight','',80,undefined,today);
  assert.deepEqual(initial.baseline,{date:'2026-12-23',value:78});
  const data=upsertGoal({...base,measurements:[...base.measurements,{date:today,values:{weight:79}}]},initial);
  const dateEdit=makeGoal(data,'weight','',80,'2027-01-01',today);
  assert.deepEqual(dateEdit.baseline,initial.baseline);
  const targetEdit=makeGoal(data,'weight','',82,undefined,today);
  assert.deepEqual(targetEdit.baseline,{date:today,value:79});
});
test('progress is directional, bounded, and based on measured change, including decreasing targets',()=>{
  const baseline={date:'2026-12-01',value:40};
  const goal={metric:'strength',exerciseId:'bench',target:50,setOn:'2026-12-01',baseline};
  const initialStatus=goalStatus(goal,[baseline]);
  assert.equal(initialStatus.percent,0);
  assert.equal(initialStatus.remaining,10);
  const mid=goalStatus(goal,[baseline,{date:today,value:45}]);
  assert.equal(mid.percent,50);assert.equal(mid.remaining,5);assert.equal(mid.state,'tracking');
  const above=goalStatus(goal,[baseline,{date:today,value:52}]);
  assert.equal(above.percent,100);assert.equal(above.remaining,0);assert.equal(above.state,'passed');
  const below=goalStatus(goal,[baseline,{date:today,value:35}]);
  assert.equal(below.percent,0);assert.equal(below.remaining,15);
  const down={metric:'waist',target:80,setOn:'2026-12-01',baseline:{date:'2026-12-01',value:82}};
  const downStatus=goalStatus(down,[down.baseline,{date:today,value:81}]);
  assert.equal(downStatus.percent,50);assert.equal(downStatus.remaining,1);
  assert.equal(goalStatus(down,[down.baseline,{date:today,value:80}]).state,'matched');
});
test('equal-value goals show distance instead of dividing by zero, and recordless goals await a measurement',()=>{
  const baseline={date:today,value:40};
  const equal={metric:'strength',exerciseId:'bench',target:40,setOn:today,baseline};
  assert.equal(goalStatus(equal,[baseline]).state,'matched');
  assert.equal(goalStatus(equal,[baseline]).percent,null);
  assert.equal(goalStatus(equal,[{date:today,value:41}]).remaining,1);
  const noData=makeGoal(emptyProgress(),'strength','bench',50,undefined,today);
  assert.equal(goalStatus(noData,[]).state,'awaiting');
  let data=upsertGoal(emptyProgress(),noData);
  data=attachMissingBaselines({...data,strength:[{date:today,id:'x',exerciseId:'bench',name:'Bench',load:40,reps:8}]},today);
  assert.deepEqual(findGoal(data,'strength','bench').baseline,{date:today,value:40});
  const next=attachMissingBaselines({...data,strength:[...data.strength,{date:today,id:'x2',exerciseId:'bench',name:'Bench',load:45,reps:8}]},today);
  assert.equal(findGoal(next,'strength','bench').baseline.value,40);
});
test('existing histories migrate without losing data and target persistence stays member-specific',()=>{
  const actualDay=localDate();
  const base={measurements:[{date:actualDay,values:{weight:78}}],strength:[]};
  saveProgress('member-a',base);
  assert.deepEqual(readProgress('member-a'),base);
  const goal=makeGoal(readProgress('member-a'),'weight','',80,undefined,actualDay);
  saveProgress('member-a',upsertGoal(readProgress('member-a'),goal));
  assert.equal(findGoal(readProgress('member-a'),'weight').target,80);
  assert.equal(findGoal(readProgress('member-b'),'weight'),undefined);
  assert.deepEqual(readProgress('member-a').measurements,base.measurements);
  const seed=demoProgress('sample-preview',actualDay);
  assert.ok(seed.goals.length>=2);
  saveProgress('sample-preview',{measurements:seed.measurements,strength:seed.strength});
  assert.ok(readProgress('sample-preview').goals.length>=2);
  saveProgress('sample-preview',{...readProgress('sample-preview'),goals:[]});
  assert.equal(readProgress('sample-preview').goals.length,0);
});
test('malformed targets are discarded independently from valid progress history',()=>{
  const base={measurements:[{date:localDate(),values:{weight:78}}],strength:[]};
  store.set(storageKey('member-a'),JSON.stringify({...base,goals:[null,{metric:'strength',target:50,setOn:localDate()},{metric:'weight',target:80,setOn:localDate(),reviewDate:'bad-date'}]}));
  const result=readProgress('member-a');
  assert.deepEqual(result.measurements,base.measurements);
  assert.deepEqual(result.goals,[]);
});
