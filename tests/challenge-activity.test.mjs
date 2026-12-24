import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countCurrentChallenges } from '../src/challenge-activity.ts';
const time=Date.parse('2026-12-24T12:00:00Z');
const future='2026-12-25T12:00:00Z', past='2026-12-23T12:00:00Z';
const round=(id,extra={})=>({id,open:true,deadline:future,winnerId:null,cancelledAt:null,...extra});
const event=(status,extra={})=>({status,endsAt:future,roundId:null,...extra});
test('current challenge signal counts only ongoing or upcoming events and open polls',()=>{
 const rounds=[round('open'),round('expired',{deadline:past}),round('selected',{winnerId:'e'}),round('cancelled',{cancelledAt:past}),round('closed',{open:false})];
 const challenges=[event('active'),event('registration'),event('proposed',{roundId:'open'}),event('proposed',{roundId:'expired'}),event('proposed',{roundId:'selected'}),event('proposed',{roundId:'cancelled'}),event('proposed',{roundId:'closed'}),event('completed'),event('cancelled'),event('not_selected'),event('active',{endsAt:past}),event('registration',{endsAt:past})];
 assert.equal(countCurrentChallenges({rounds,challenges},time),3);
 assert.equal(countCurrentChallenges({rounds,challenges},Date.parse(future)),0);
});
test('empty or archived-only data never attracts attention',()=>{
 assert.equal(countCurrentChallenges({rounds:[],challenges:[]},time),0);
 assert.equal(countCurrentChallenges({rounds:[],challenges:[event('completed'),event('not_selected'),event('cancelled')]},time),0);
});
