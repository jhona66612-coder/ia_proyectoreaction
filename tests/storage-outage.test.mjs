import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
test('database outage is reported, recovery works, and retries never reset saved moves',async()=>{
 let offline=true,failWrite=false;const rows=new Map();
 const upstream=http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json');
  if(offline||failWrite&&req.method==='POST'){res.writeHead(503);res.end('{"message":"paused"}');return;}
  if(req.method==='POST'){let data='';for await(const chunk of req)data+=chunk;const record=JSON.parse(data);rows.set(record.id,record.payload);res.end('[]');}
  else{const url=new URL(req.url,'http://local'),id=url.searchParams.get('id')?.slice(3);res.end(JSON.stringify(rows.has(id)?[{payload:rows.get(id)}]:[]));}
 });
 await new Promise(resolve=>upstream.listen(0,'127.0.0.1',resolve));
 const child=spawn(process.execPath,['server/server.mjs'],{env:{...process.env,PORT:'3188',SUPABASE_URL:`http://127.0.0.1:${upstream.address().port}`,SUPABASE_PUBLISHABLE_KEY:'test-publishable'},stdio:'ignore'});
 try{
  const base='http://127.0.0.1:3188';let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base+'/health')).ok){ready=true;break;}}catch{}await delay(50);}assert(ready);
  let cookie='';const send=async(path,data)=>{const response=await fetch(base+'/api/'+path,{headers:{'Content-Type':'application/json',Cookie:cookie},...(data?{method:'POST',body:JSON.stringify(data)}:{})});if(response.headers.has('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];return {status:response.status,body:await response.json()};};
  assert.equal((await send('status')).status,503);assert.equal((await send('session')).body.code,'STORAGE_UNAVAILABLE');
  const request={rows:8,cols:6,rules:'classic',mode:'human-human',creationId:randomUUID()};
  assert.equal((await send('new',request)).body.code,'STORAGE_UNAVAILABLE');assert.equal(rows.size,0);
  offline=false;assert.equal((await send('status')).body.available,true);
  let result=await send('new',request);assert.equal(result.status,200);assert.equal(rows.size,1);
  result=await send('move',{revision:result.body.revision,index:7});assert.equal(result.body.game.moves,1);
  const retry=await send('new',request);assert.equal(retry.body.game.moves,1);assert.equal(retry.body.revision,result.body.revision);
  failWrite=true;const replacement={...request,creationId:randomUUID()};assert.equal((await send('new',replacement)).status,503);assert.equal((await send('session')).body.game.moves,1,'failed save preserves the old game');
  failWrite=false;result=await send('new',replacement);assert.equal(result.status,200);assert.equal(result.body.game.moves,0);assert.equal(rows.size,1);
 }finally{child.kill();await new Promise(resolve=>upstream.close(resolve));}
});
