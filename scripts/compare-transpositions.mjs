import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import os from 'node:os';
import {chooseMove} from '../shared/ai.mjs';
import {comparisonPositions} from './fixtures/transpositions.mjs';

const repetitions=5;
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const rows=[];
for(const fixture of comparisonPositions()) {
  const {state,name,seed,depth,samples}=fixture;
  const options={seed,depth,samples,budget:1200};
  // Both variants warm up. Timed runs alternate order, never run concurrently.
  for(const useTranspositions of [false,true])chooseMove(state,{...options,useTranspositions});
  const runs={off:[],on:[]};
  for(let repetition=0;repetition<repetitions;repetition++) {
    for(const useTranspositions of repetition%2?[true,false]:[false,true]) {
      const d=chooseMove(state,{...options,useTranspositions});
      assert.equal(d.metrics.depth,depth,`${name}: incomplete depth`);
      assert.equal(d.metrics.timeLimited,false,`${name}: timeout`);
      runs[useTranspositions?'on':'off'].push(d);
    }
  }
  const baseline=runs.off[0];
  for(const d of [...runs.off,...runs.on]) {
    assert.equal(d.index,baseline.index,`${name}: different move`);
    assert.equal(d.metrics.score,baseline.metrics.score,`${name}: different value`);
    assert.deepEqual(d.alternatives,baseline.alternatives,`${name}: different alternatives`);
  }
  const summary=variant=>({move:variant[0].index,score:variant[0].metrics.score,nodes:variant[0].metrics.nodes,expandedNodes:variant[0].metrics.expandedNodes,evaluations:variant[0].metrics.evaluations,cacheHits:variant[0].metrics.cacheHits,cacheReturns:variant[0].metrics.cacheReturns,cacheCutoffs:variant[0].metrics.cacheCutoffs,cacheSize:variant[0].metrics.cacheSize,medianMs:median(variant.map(d=>d.metrics.timeMs)),runs:variant.map(d=>d.metrics)});
  const off=summary(runs.off),on=summary(runs.on);
  rows.push({name,seed,depth,samples,position:state,off,on,nodeReductionPct:+((1-on.nodes/off.nodes)*100).toFixed(2),timeReductionPct:+((1-on.medianMs/off.medianMs)*100).toFixed(2),equivalent:true});
  console.log(`${name}: ${off.nodes} -> ${on.nodes} estados; ${off.medianMs} -> ${on.medianMs} ms; ${on.cacheReturns} reutilizaciones`);
}
const totals={offNodes:rows.reduce((n,r)=>n+r.off.nodes,0),onNodes:rows.reduce((n,r)=>n+r.on.nodes,0),cacheReturns:rows.reduce((n,r)=>n+r.on.cacheReturns,0),offMedianMsSum:rows.reduce((n,r)=>n+r.off.medianMs,0),onMedianMsSum:rows.reduce((n,r)=>n+r.on.medianMs,0)};
totals.nodeReductionPct=+((1-totals.onNodes/totals.offNodes)*100).toFixed(2);
totals.timeReductionPct=+((1-totals.onMedianMsSum/totals.offMedianMsSum)*100).toFixed(2);
const result={kind:'transposition-comparison',measuredAt:new Date().toISOString(),environment:{node:process.version,platform:process.platform,arch:process.arch,cpu:os.cpus()[0]?.model},protocol:{repetitions,order:'alternating',warmupsPerVariant:1,depth:5,budgetMs:1200,allDepthsCompleted:true,weights:'DEFAULT_WEIGHTS',timing:'AI computation only; excludes HTTP, animation and database',positionCount:rows.length},totals,rows,note:'Finite sample. Time may increase when table lookup overhead exceeds reuse. No claim of stronger play; complete-depth moves, scores and top alternatives match.'};
await mkdir(new URL('../results/',import.meta.url),{recursive:true});
await writeFile(new URL('../results/transpositions.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(totals));
