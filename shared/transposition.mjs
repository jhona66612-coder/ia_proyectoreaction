// One table per chooseMove call: weights, beliefs and root player stay fixed.
// Keep the full simulated state, not a lossy hash or the secret server map.
export function transpositionKey(state, remaining) {
  let key=state.rules+'|'+String.fromCharCode(remaining,state.rows,state.cols,state.turn,state.moves,+state.played[1],+state.played[2],state.winner===null?3:state.winner);
  for(const c of state.cells) {
    // One fixed UTF-16 unit per cell: compact and collision-free for game values.
    // Fall back to JSON for unusual external states instead of truncating a value.
    if(c.owner<0||c.owner>2||c.charge<0||c.charge>2047||!Number.isInteger(c.charge)||(c.event??3)<0||(c.event??3)>3) {
      return 'JSON:'+JSON.stringify([remaining,state.rows,state.cols,state.rules,state.turn,state.moves,state.played,state.winner,state.cells]);
    }
    key+=String.fromCharCode(c.charge*24+(c.event??3)*6+(+c.revealed)*3+c.owner);
  }
  return key;
}

export class TranspositionTable {
  constructor(limit = 12000) {
    this.limit = Math.max(0, Math.min(20000, Math.floor(limit) || 0));
    this.entries = new Map();
    this.hits = 0;
    this.returns = 0;
    this.cutoffs = 0;
    this.stores = 0;
  }

  probe(key, alpha, beta) {
    const entry = this.entries.get(key);
    if (!entry) return {alpha, beta, found: false};
    this.hits++;
    if (entry.flag === 'EXACT') {
      this.returns++;
      return {alpha, beta, found: true, value: entry.value};
    }
    if (entry.flag === 'LOWER') alpha = Math.max(alpha, entry.value);
    if (entry.flag === 'UPPER') beta = Math.min(beta, entry.value);
    if (alpha >= beta) {
      this.returns++;
      this.cutoffs++;
      return {alpha, beta, found: true, value: entry.value};
    }
    return {alpha, beta, found: false};
  }

  store(key, value, flag = 'EXACT') {
    // Preserve an exact result; never grow past the per-decision memory limit.
    if (this.entries.get(key)?.flag === 'EXACT') return;
    if (!this.entries.has(key) && this.entries.size >= this.limit) return;
    this.entries.set(key, {value, flag});
    this.stores++;
  }
}
