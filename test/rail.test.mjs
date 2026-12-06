import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultLimits,dockBand,docks,field,rail,resistances} from '../src/stock.mjs';
import {flux,stroke} from '../src/loop.mjs';
import {adopt,advanceManual,advanceOrder,completed,currentPosition,evaluate,setLimits,start,terminalCurrent} from '../src/order.mjs';
import {judgment,measure,mount,nextAllowed} from '../src/receiver.mjs';
import {pack,seal,unpack} from '../src/archive.mjs';
import {art,dockCSV,image,railCSV} from '../src/evidence.mjs';

const eq=(a,b)=>assert.ok(Math.abs(a-b)<1e-11,`${a} differs from ${b}`);
const first=(key='opposed')=>advanceManual(start(key,'fixture'),1,2);
const comparison=key=>advanceManual(advanceManual(first(key),2,2),1,2);
const locked=(key='R1-222',limits=defaultLimits)=>adopt(setLimits(first(),limits),key);
function full(key='R1-222',limits=defaultLimits){
  let run=locked(key,limits);
  for(const _ of run.choice.moves) run=advanceOrder(run);
  return run;
}
const received=dock=>measure(mount(seal(full()),dock));

test('stock: right cassettes use genuinely opposite signs',()=>assert.deepEqual([field('opposed').right,field('aligned').right],[-1,1]));
test('stock: a marked two-unit loop moves through all seven units',()=>assert.deepEqual([rail.start,rail.exit,rail.width],[-2,5,2]));
test('stock: marked resistances and real receiver band',()=>assert.deepEqual([resistances,dockBand,docks.cover.covered],[[1,2,3],[.075,.25],true]));
test('stock: rejects an unmarked cassette',()=>assert.throws(()=>field('invalid'),/named field/));

test('loop: signed right overlap makes opposite physical flux',()=>assert.deepEqual([flux('opposed',2),flux('aligned',2)],[-1,1]));
test('loop: at the first stroke shared actual current is negative',()=>{
  const row=first().rows[0]; eq(row.after,-.4);eq(row.mean,-.2);eq(row.heat,.08);
});
test('loop: actual x2 current flips only in the opposed socket',()=>{
  eq(terminalCurrent(comparison('opposed')),98/125);
  eq(terminalCurrent(comparison('aligned')),-2/125);
});
test('loop: step energy balances mean work and real stored change',()=>{
  for(const row of full().rows){eq(row.heat+row.stored,row.work);eq(row.work,row.emf*row.mean);}
});
test('loop: outside the magnetic windows resistance still drains current',()=>{
  const row=stroke('opposed',5,-.3,0,2);eq(row.emf,0);eq(row.after,-.06);eq(row.mean,-.18);
});
test('stock: both cassette labels distinguish the right field orientation',()=>assert.deepEqual([field('aligned').label,field('opposed').label],['Right aligned','Right opposed']));

test('order: exact fast and low-heat non-dominated routes',()=>{
  const list=evaluate(first());assert.equal(list.count,39);assert.equal(list.feasible.length,14);
  assert.deepEqual(list.frontier.map(o=>o.id),['R1-222','R3-2121']);
  eq(list.frontier[0].peak,.36);eq(list.frontier[1].peak,1/3);
});
test('order: tight four works and tight three preserves the first stroke',()=>{
  const limited=setLimits(first(),{clocks:4,heat:.34,current:.35});assert.deepEqual(evaluate(limited).frontier.map(o=>o.id),['R3-2121']);
  const rejected=setLimits(limited,{clocks:3,heat:.34,current:.35});assert.equal(evaluate(rejected).frontier.length,0);assert.deepEqual(rejected.rows,limited.rows);
});
test('order: previews require the first actual opposed stroke',()=>{
  assert.throws(()=>evaluate(start('opposed','fixture')),/actual first stroke/);
  assert.throws(()=>evaluate(first('aligned')),/actual first stroke/);
});
test('order: cant replace a live route with another resistor',()=>{
  const run=advanceOrder(locked());assert.throws(()=>advanceManual(run,1,2),/adopted order/);assert.throws(()=>setLimits(run,defaultLimits),/actual first stroke/);
});
test('evidence: non-frontier proposals never write actual stroke evidence',()=>{
  const run=first(); evaluate(run); assert.throws(()=>adopt(run,'R2-222'),/non-dominated/);
  assert.equal(railCSV(run).trim().split('\n').length,2);
});
test('order: real finishing stroke has the adopted residual',()=>{
  const run=full();assert.equal(currentPosition(run),5);assert.ok(completed(run));eq(terminalCurrent(run),-.3);assert.throws(()=>advanceOrder(run),/No remaining/);
});
test('evidence: invalid travel never produces a row in the original ledger',()=>{
  const empty=start('opposed','fixture'); const run=first();
  assert.throws(()=>advanceManual(empty,2,2),/one real unit/);assert.throws(()=>advanceManual(run,0,2),/marked movement/);
  assert.deepEqual([empty,run].map(item=>railCSV(item).trim().split('\n').length),[1,2]);
});

test('receiver: same physical source slow passes and fast fails the second clock',()=>{
  const source=seal(full());const slow=measure(measure(mount(source,'slow')));const fast=measure(measure(mount(source,'fast')));
  eq(slow.readings[1].mean,-.1125);eq(fast.readings[1].mean,-.036);
  assert.deepEqual([judgment(slow),judgment(fast)],[{verdict:'Accept',firstFail:null},{verdict:'Reject',firstFail:2}]);
});
test('receiver: covered second clock remains genuinely unread',()=>{
  const receipt=received('cover');assert.throws(()=>measure(receipt),/covered/);assert.equal(receipt.readings.length,1);assert.equal(judgment(receipt).verdict,'Pending');
  assert.deepEqual([nextAllowed(mount(seal(full()),'cover')),nextAllowed(receipt)],[true,false]);
});
test('receiver: dock button is live only while a real clock can be read',()=>{
  assert.equal(nextAllowed(null),false);assert.equal(nextAllowed(measure(measure(mount(seal(full()),'fast')))),false);
  assert.equal(nextAllowed(measure(mount(seal(full()),'fast'))),true);
});
test('receiver: local current starts from the sealed real state',()=>{
  const receipt=received('slow');eq(receipt.readings[0].before,-.3);eq(receipt.readings[0].mean,-.225);assert.equal(receipt.readings[0].flux,0);
});
test('receiver: only the fixed fastest seal is supported by these docks',()=>assert.throws(()=>mount(seal(full('R3-2121')),'slow'),/completed fast/));
test('receiver: cannot supply an extra clock',()=>assert.throws(()=>measure(measure(received('fast'))),/already been read/));

test('archive: first real adopted move can reopen on the same carriage',()=>{
  const run=advanceOrder(locked());const restored=unpack(pack('rail',run)).data;
  assert.deepEqual(restored,run);assert.deepEqual(advanceOrder(restored),advanceOrder(run));
});
test('archive: a physically unfinished carriage cannot seal',()=>assert.throws(()=>seal(advanceOrder(locked())),/Complete the adopted/));
test('archive: actual sealed residual survives replay',()=>{
  const item=seal(full());assert.deepEqual(unpack(pack('seal',item)).data,item);
});
test('archive: change local true current then recompute checksum still fails',()=>{
  const receipt=received('fast');receipt.readings[0].mean=0;
  assert.throws(()=>unpack(pack('receipt',receipt)),/dock readings differ/);
});
test('archive: source data changed then checksum rebuilt is rejected',()=>{
  const item=seal(full());item.run.rows[2].after=4;
  assert.throws(()=>unpack(pack('seal',item)),/differs from replay/);
});

test('evidence: geometry picture matches but actual field raster differs',()=>{
  const opposed=comparison('opposed'),aligned=comparison('aligned');
  const common=image(opposed,false,-1);assert.equal(common.length,art.width*art.height*4);
  assert.deepEqual(common,image(aligned,false,1));assert.notDeepEqual(image(opposed,true,-1),image(aligned,true,1));
});
test('evidence: actual stroke CSV includes only real completed steps',()=>{
  const rows=railCSV(advanceOrder(locked())).trim().split('\n');assert.equal(rows.length,3);assert.ok(rows[2].startsWith('fixture,opposed,2,-1,1,2,1,'));
});
test('evidence: covered second clock has an explicitly empty sample',()=>{
  const state=received('cover');assert.match(dockCSV(state,judgment(state)),/cover,2,,,,,,Pending,/);
});
