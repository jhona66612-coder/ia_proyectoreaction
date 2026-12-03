import {createGame,applyMove,observe,legalMoves,rng} from '../../shared/engine.mjs';

export function comparisonPositions() {
  const fixtures=[];
  for(const [name,seed,rules,plies] of [
    ['Clásico · apertura',16,'classic',2],
    ['Clásico · desarrollo',27,'classic',8],
    ['Clásico · medio juego',39,'classic',14],
    ['Táctico · apertura',8,'tactical',0],
    ['Táctico · desarrollo',22,'tactical',6],
    ['Táctico · medio juego',63,'tactical',10]
  ]) {
    let state=createGame({rows:4,cols:4,seed,rules}),random=rng(seed+100);
    for(let i=0;i<plies&&state.winner===null;i++) {
      const moves=legalMoves(state);
      const next=applyMove(state,moves[Math.floor(random()*moves.length)]).state;
      if(next.winner!==null)break;
      state=next;
    }
    fixtures.push({name,seed,depth:5,samples:rules==='classic'?1:3,state:observe(state)});
  }
  return fixtures;
}
