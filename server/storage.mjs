import {createHash} from 'node:crypto';
export const persistent=Boolean(process.env.SUPABASE_URL&&process.env.SUPABASE_PUBLISHABLE_KEY);
const memory=new Map();
export const sessionId=token=>createHash('sha256').update(token).digest('hex');
export class StorageUnavailableError extends Error {
  constructor(upstreamStatus){super('El servicio de guardado no está disponible. Reintenta en unos minutos; tu última partida guardada se conserva.');this.status=503;this.code='STORAGE_UNAVAILABLE';this.upstreamStatus=upstreamStatus;}
}
async function request(token,method,body,{probe=false}={}) {
  const url=new URL('/rest/v1/reaction_sessions',process.env.SUPABASE_URL);
  if(method==='GET'){url.searchParams.set('id',`eq.${sessionId(token)}`);url.searchParams.set('select','payload');}
  if(method==='POST')url.searchParams.set('on_conflict','id');
  if(probe){url.searchParams.delete('id');url.searchParams.set('select','id');url.searchParams.set('limit','0');}
  try {
    const response=await fetch(url,{method,signal:AbortSignal.timeout(8000),headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'x-session-token':token,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},...(body?{body:JSON.stringify(body)}:{})});
    if(!response.ok)throw new StorageUnavailableError(response.status);
    return method==='GET'?await response.json():null;
  }catch(error){if(error instanceof StorageUnavailableError)throw error;throw new StorageUnavailableError();}
}
// A side-effect-free check, on demand only. Configuration alone is not connectivity.
export async function checkStorage(){if(persistent)await request('0'.repeat(64),'GET',undefined,{probe:true});return {available:true,mode:persistent?'Supabase':'Memoria local'};}
export async function read(token) {if(!token)return null;if(!persistent)return memory.get(sessionId(token))?.payload??null;const rows=await request(token,'GET');return rows[0]?.payload??null;}
export async function save(token,payload) {
  if(persistent)await request(token,'POST',{id:sessionId(token),payload,updated_at:new Date().toISOString()});
  else {memory.set(sessionId(token),{payload,updated:Date.now()});if(memory.size>1000)memory.delete(memory.keys().next().value);}
}
