import test from 'node:test';
import assert from 'node:assert/strict';
import {launchGame,pendingGame} from '../public/start-flow.js';
import {requestAPI} from '../public/api.js';
test('creation travels in the destination URL, and blocked popups continue in the same tab',()=>{
 const options={rows:8,cols:6,rules:'tactical',mode:'human-ai'};
 for(const popup of ['open','blocked','throws']){
  let opened,assigned,focused=false;
  launchGame(options,{open(url){opened=url;if(popup==='throws')throw new Error('blocked');return popup==='open'?{focus(){focused=true;}}:null;},location:{assign(url){assigned=url;}}});
  assert.equal(focused,popup==='open');assert.equal(assigned,popup==='open'?undefined:opened);
  let saved,replaced;const browser={document:{referrer:'http://local/'},location:{origin:'http://local',hash:new URL(opened,'http://local').hash},sessionStorage:{setItem(k,v){saved=v;},getItem(){return saved;}},history:{replaceState(a,b,url){replaced=url;}}};
  const request=pendingGame(browser);assert.deepEqual({...request,creationId:undefined},{...options,requireConfirmation:false,creationId:undefined});assert.match(request.creationId,/^[a-f0-9-]{36}$/);assert.equal(replaced,'/play');
  browser.location.hash='';assert.deepEqual(pendingGame(browser),request,'reload retries the same request, not another game');
  browser.document.referrer='https://external.example/';browser.location.hash=new URL(opened,'http://local').hash;assert.equal(pendingGame(browser).requireConfirmation,true);
 }
});
test('API preserves service errors and handles HTML cold starts and network failures',async()=>{
 await assert.rejects(requestAPI('new',{}, {fetcher:async()=>new Response(JSON.stringify({error:'Guardado no disponible',code:'STORAGE_UNAVAILABLE'}),{status:503})}),e=>e.status===503&&e.code==='STORAGE_UNAVAILABLE');
 await assert.rejects(requestAPI('new',{}, {fetcher:async()=>new Response('<html>Starting</html>',{status:503})}),e=>e.code==='SERVER_UNAVAILABLE'&&!e.message.includes('JSON'));
 await assert.rejects(requestAPI('new',{}, {fetcher:async()=>{throw new TypeError('fetch failed');}}),e=>e.code==='NETWORK_ERROR');
});
test('requests that never respond time out and can be retried',async()=>{
 await assert.rejects(requestAPI('new',{}, {timeout:15,fetcher:(url,{signal})=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(new Error('aborted'))))}),e=>e.code==='REQUEST_TIMEOUT');
 assert.deepEqual(await requestAPI('new',{}, {fetcher:async()=>new Response('{"game":{"moves":0}}')}),{game:{moves:0}});
});
