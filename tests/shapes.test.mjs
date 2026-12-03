import test from 'node:test';
import assert from 'node:assert/strict';
import {activeCell,neighbors,capacity,createGame,legalMoves,applyMove,validMap,observe} from '../shared/engine.mjs';
import {chooseMove} from '../shared/ai.mjs';
import {infer} from '../shared/belief.mjs';

test('board shapes form connected symmetric graphs with usable cells',()=>{
 for(const shape of ['rectangle','triangle','hexagon'])for(const [rows,cols] of [[4,4],[6,6],[8,6],[12,10]]){
  const cells=Array.from({length:rows*cols},(_,i)=>i).filter(i=>activeCell(i,rows,cols,shape));
  const visited=new Set([cells[0]]),queue=[cells[0]];
  while(queue.length){const i=queue.shift();for(const j of neighbors(i,rows,cols,shape)){assert(neighbors(j,rows,cols,shape).includes(i));if(!visited.has(j)){visited.add(j);queue.push(j);}}}
  assert.equal(visited.size,cells.length,shape);assert(cells.every(i=>neighbors(i,rows,cols,shape).length>=1));
 }
 assert.equal(neighbors(14,6,6,'hexagon').length,6);
});
test('tactical maps and AI respect playable cells for every shape',()=>{
 for(const shape of ['rectangle','triangle','hexagon'])for(let seed=1;seed<=5;seed++){
  const s=createGame({rows:6,cols:6,shape,seed});
  assert(validMap(s.cells.map(c=>c.event),6,6,shape));
  const hidden=s.cells.findIndex((_,i)=>!activeCell(i,6,6,shape));
  if(hidden>=0){assert(!legalMoves(s).includes(hidden));assert.throws(()=>applyMove(s,hidden),/fuera del tablero/);}
  const b=infer(observe(s));assert.equal(b.unknown,legalMoves(s).length);
  const decision=chooseMove(observe(s),{depth:1,budget:500,samples:1});assert(legalMoves(s).includes(decision.index));
 }
});
test('explosion distributes one charge to each hexagonal neighbor',()=>{
 let s=createGame({rows:6,cols:6,shape:'hexagon',rules:'classic'}),i=14;
 s.played=[false,true,true];s.turn=1;s.cells[34].owner=2;s.cells[34].charge=1;s.cells[i].owner=1;s.cells[i].charge=capacity(i,6,6,'hexagon');
 const result=applyMove(s,i,{animate:true});const frame=result.timeline.find(x=>x.kind==='explode');
 assert.equal(frame.targets.length,6);assert.equal(frame.before.charge-frame.after.charge,6);
});
