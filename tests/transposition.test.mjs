import test from 'node:test';
import assert from 'node:assert/strict';
import {TranspositionTable,transpositionKey} from '../shared/transposition.mjs';
import {createGame,observe,legalMoves} from '../shared/engine.mjs';
import {chooseMove} from '../shared/ai.mjs';
import {comparisonPositions} from '../scripts/fixtures/transpositions.mjs';

test('memory preserves completed-depth decisions, values and alternatives on classic and hidden-event positions',()=>{
  let reused=0;
  for(const {name,state,seed,samples} of comparisonPositions()) {
    const options={depth:5,budget:1200,seed,samples};
    const off=chooseMove(state,{...options,useTranspositions:false});
    const on=chooseMove(state,{...options,useTranspositions:true});
    for(const d of [off,on])assert.equal(d.metrics.depth,5,name);
    assert.equal(on.index,off.index,name);
    assert.equal(on.metrics.score,off.metrics.score,name);
    assert.deepEqual(on.alternatives,off.alternatives,name);
    assert(on.metrics.nodes<=off.metrics.nodes,name);
    assert.equal(on.metrics.nodes+on.metrics.cacheReturns,on.metrics.searchCalls);
    reused+=on.metrics.cacheReturns;
  }
  assert(reused>0);
});

test('table distinguishes exact values, lower bounds and upper bounds',()=>{
  const table=new TranspositionTable();
  table.store('exact',4,'EXACT');
  assert.equal(table.probe('exact',-10,10).value,4);
  table.store('lower',5,'LOWER');
  assert.deepEqual(table.probe('lower',0,9),{alpha:5,beta:9,found:false});
  assert.equal(table.probe('lower',0,4).value,5);
  table.store('upper',-3,'UPPER');
  assert.deepEqual(table.probe('upper',-9,2),{alpha:-9,beta:-3,found:false});
  assert.equal(table.probe('upper',-2,2).value,-3);
  table.store('exact',10,'LOWER');
  assert.equal(table.probe('exact',-20,20).value,4);
});

test('key separates depth, sampled hidden worlds, draw counter and terminal conditions',()=>{
  const state=createGame({rows:4,cols:4,seed:7});
  const original=transpositionKey(state,2);
  for(const mutate of [s=>s.turn=2,s=>s.moves=299,s=>s.played[1]=true,s=>s.winner=0,s=>s.cells[0].event=9,s=>s.cells[0].revealed=true,s=>s.cells[0].owner=1,s=>s.cells[0].charge=1]) {
    const copy=structuredClone(state);mutate(copy);assert.notEqual(transpositionKey(copy,2),original);
  }
  assert.notEqual(transpositionKey(state,1),original);
});

test('bounded memory and separate calls do not leak learned values between decisions',()=>{
  const s=observe(createGame({rows:4,cols:4,rules:'classic'}));
  const options={depth:3,samples:3,budget:1200,tableLimit:3};
  const a=chooseMove(s,options),b=chooseMove(s,options);
  assert.equal(a.metrics.cacheSize,3);
  assert.deepEqual(a.alternatives,b.alternatives);
  assert.equal(a.metrics.cacheReturns,b.metrics.cacheReturns);
  const different=chooseMove(s,{...options,weights:[1,9,2,8,3]});
  const reference=chooseMove(s,{...options,weights:[1,9,2,8,3],useTranspositions:false});
  assert.deepEqual(different.alternatives,reference.alternatives);
});

test('timeout with memory still returns a legal move and respects capacity',()=>{
  const s=observe(createGame({rows:12,cols:10,difficulty:'expert'}));
  const d=chooseMove(s,{depth:6,budget:20,tableLimit:100});
  assert(legalMoves(s).includes(d.index));
  assert(d.metrics.timeLimited);
  assert(d.metrics.cacheSize<=100);
});
