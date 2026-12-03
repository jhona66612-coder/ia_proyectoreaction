import {ReactionAnimator} from './animation.js';
import {requestAPI} from './api.js';
import {launchGame,pendingGame,clearPendingGame} from './start-flow.js';
const $=id=>document.getElementById(id),esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const playPage=location.pathname.replace(/\/$/,'')==='/play';
let current=null,busy=false,autoplay=false,autoTimer=null,labTimer=null,labResult=null,audio=null,displayBelief=null;
let creationRequest=null,connectionState='loading',settingsTouched=false,restoreSequence=0;
const number=n=>Number(n??0).toLocaleString('es-BO'),coord=(i,cols)=>`${String.fromCharCode(65+i%cols)}${Math.floor(i/cols)+1}`;
function playerName(p){return current?.game.mode==='ai-ai'?`Agente ${p===1?'Menta':'Coral'}`:current?.game.mode==='human-ai'?(p===1?'Tú':'Agente IA'):`Jugador ${p}`;}
const winnerText=()=>current.game.winner===1&&current.game.mode==='human-ai'?'Ganaste la partida':current.game.winner?playerName(current.game.winner)+' gana':'Empate';
function toast(message,error=false){$('toast').textContent=message;$('toast').classList.toggle('error',error);$('toast').hidden=false;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('toast').hidden=true,error?8500:4000);}
function connection(){const ready=connectionState==='ready';$('connection').textContent=ready?(current?.persistence==='Supabase'?'Supabase conectado':'Listo para jugar'):connectionState==='error'?'Guardado no disponible':'Conectando…';$('connection').classList.toggle('ready',ready);}
async function api(path,data){try{const result=await requestAPI(path,data);if(['session','new','move','ai','weights'].includes(path)){connectionState='ready';$('setup-error').hidden=true;}return result;}catch(error){if(error.status>=500||['NETWORK_ERROR','REQUEST_TIMEOUT','SERVER_UNAVAILABLE'].includes(error.code)){connectionState='error';connection();}throw error;}}
function isAITurn(){const g=current?.game;return g&&g.winner===null&&(g.mode==='ai-ai'||g.mode==='human-ai'&&g.turn===2);}
function threshold(i,g){const r=Math.floor(i/g.cols),c=i%g.cols;return 4-(r===0||r===g.rows-1?1:0)-(c===0||c===g.cols-1?1:0);}
const caption=text=>$('reaction-caption').textContent=text;
const animator=new ReactionAnimator({board:$('board'),paint:paintCell,caption,speed:()=>$('animation-speed').value});
function cellContent(c,i,g){const prob=displayBelief?.cells[i];return `${c.charge?`<span class="molecule count-${Math.min(c.charge,4)}"><span class="rotor">${Array.from({length:Math.min(c.charge,4)},()=>'<i class="sphere"></i>').join('')}</span></span>`:''}${c.event===1?'<span class="event trap" title="Trampa de un solo uso">×</span>':c.event===2?'<span class="event" title="Ventaja de un solo uso">+</span>':''}${$('risk-toggle').checked&&!c.revealed&&prob?`<span class="risk">${Math.round(prob.trap*100)}%</span>`:''}<span class="charge-label" aria-hidden="true">${c.charge}/${threshold(i,g)}</span>`;}
function paintCell(i,c){
 const b=$('board').querySelector(`[data-index="${i}"]`),g=current.game;if(!b)return;
 b.classList.toggle('p1',c.owner===1);b.classList.toggle('p2',c.owner===2);b.classList.toggle('critical',c.charge===threshold(i,g)-1);
 b.innerHTML=cellContent(c,i,g);b.dataset.signature=JSON.stringify(c)+$('risk-toggle').checked;
 b.setAttribute('aria-label',`${coord(i,g.cols)}, ${c.owner?playerName(c.owner):'vacía'}, ${c.charge} cargas, explota con ${threshold(i,g)}${c.event===1?', trampa'+(c.revealed?' consumida':' oculta'):c.event===2?', ventaja'+(c.revealed?' consumida':' oculta'):''}`);
}
function fitBoard(){if(!playPage||!current?.game)return;const g=current.game,v=$('board-viewport'),gap=4;const width=Math.floor((v.clientWidth-22-(g.cols-1)*gap)/g.cols),height=Math.floor((v.clientHeight-35-(g.rows-1)*gap)/g.rows);const size=Math.max(44,Math.min(52,width,height));$('board').style.setProperty('--cell-size',size+'px');$('board').style.setProperty('--cols',g.cols);$('column-labels').style.gridTemplateColumns=`repeat(${g.cols},${size}px)`;$('scroll-hint').hidden=!(size*g.cols+(g.cols-1)*gap+22>v.clientWidth||size*g.rows+(g.rows-1)*gap+35>v.clientHeight);}
function drawBoard(){const g=current.game,board=$('board'),last=current.history.at(-1)?.index;
 if(board.children.length!==g.cells.length||board.dataset.shape!==`${g.cols}x${g.rows}`){board.replaceChildren();board.dataset.shape=`${g.cols}x${g.rows}`;g.cells.forEach((_,i)=>{const b=document.createElement('button');b.className='cell';b.dataset.index=i;board.append(b);});$('column-labels').innerHTML=Array.from({length:g.cols},(_,i)=>`<span>${String.fromCharCode(65+i)}</span>`).join('');}
 const route=$('path-toggle').checked?current.analysis?.route?.path??[]:[];g.cells.forEach((c,i)=>{const b=board.children[i];if(b.dataset.signature!==JSON.stringify(c)+$('risk-toggle').checked)paintCell(i,c);b.disabled=busy||g.winner!==null||isAITurn()||(c.owner!==0&&c.owner!==g.turn);b.classList.toggle('last',i===last);b.classList.toggle('path',route.includes(i));});fitBoard();
}
function draw(){const g=current?.game;$('resume').hidden=!g;$('new-game').disabled=busy;$('confirm-new').disabled=busy;connection();if(!g||!playPage)return;
 const done=g.winner!==null,aiTurn=isAITurn();displayBelief=current.belief;drawBoard();$('move-number').textContent=`JUGADA ${g.moves+(done?0:1)}`;$('game-format').textContent=`${g.cols} × ${g.rows} · ${g.rules==='classic'?'Clásico':'Táctico'}`;
 $('arena-title').textContent=done?winnerText():busy?(aiTurn?'La IA está pensando…':'Resolviendo…'):aiTurn?'Turno del agente':g.mode==='human-ai'?'Tu turno':`Turno de ${playerName(g.turn)}`;$('arena-title').classList.toggle('coral',!done&&g.turn===2);
 $('turn-help').textContent=done?'Partida finalizada. Abre el menú para jugar otra vez.':aiTurn?(g.mode==='ai-ai'&&!autoplay?'Avanza un turno o reproduce la partida.':'El agente compara sus opciones…'):'Toca una casilla vacía o de tu color.';
 const cells=[0,0,0],orbs=[0,0,0];g.cells.forEach(c=>{if(c.owner){cells[c.owner]++;orbs[c.owner]+=c.charge;}});$('players').innerHTML=[1,2].map(p=>`<div class="player p${p} ${!done&&g.turn===p?'active':''}"><i class="player-dot"></i><div class="player-name"><strong>${esc(playerName(p))}</strong><small>${cells[p]} casillas</small></div><strong class="orb-score" aria-label="${orbs[p]} cargas">${orbs[p]}</strong></div>`).join('');
 $('result-banner').hidden=!done;if(done){autoplay=false;clearTimeout(autoTimer);$('result-banner').textContent=`${winnerText()} · ${g.reason} · ${g.moves} jugadas`;}$('demo-controls').hidden=g.mode!=='ai-ai'||done;$('step').disabled=busy||autoplay;$('autoplay').textContent=autoplay?'Pausar':'Reproducir';for(const id of ['risk-toggle','path-toggle'])$(id).disabled=busy;
 const m=current.analysis?.metrics;$('cache-returns').textContent=m?number(m.cacheReturns):'—';$('cache-size').textContent=m?number(m.cacheSize):'—';$('memory-status').textContent=m?.fallback?'El supervisor utilizó una jugada de respaldo.':current.useTranspositions===false?'Memoria desactivada para esta partida.':'Memoria activa · máximo 12.000 entradas por decisión. Cero reutilizaciones significa que no se encontró un subárbol repetido elegible.';$('nodes').textContent=m?number(m.nodes):'—';$('prunes').textContent=m?number(m.prunes):'—';$('time').textContent=m?`${Math.round(m.timeMs)} ms`:'—';$('depth').textContent=m?`${m.depth} / ${m.requestedDepth??m.depth}`:'—';$('explanation').textContent=current.analysis?.explanation??'El agente analizará el tablero después de tu jugada.';
 $('generator-summary').textContent=g.rules==='classic'?'Clásico: sin eventos ocultos':`${g.generator.traps+g.generator.bonuses} eventos · ${(g.generator.density*100).toFixed(0)}% del mapa`;$('belief-summary').textContent=`${current.belief.unknown} sin explorar · ${current.belief.trapsLeft} trampas restantes`;$('weight-summary').textContent=current.weights.map(w=>Number(w).toFixed(1)).join(' · ');
 $('history').innerHTML=current.history.length?[...current.history].reverse().slice(0,40).map(h=>`<li><span class="history-number">${h.turn}</span><i class="history-dot p${h.player}"></i><div><strong>${esc(playerName(h.player))}</strong> · ${coord(h.index,g.cols)}${h.explosions?` · ${h.explosions} explosiones`:''}${h.events.filter(e=>e.kind==='reveal'&&e.event).map(e=>`<br>${coord(e.index,g.cols)}: ${e.event===1?'trampa · vacía la celda':'ventaja · +1 carga'}`).join('')}</div></li>`).join(''):'<li class="empty-state">Tu primera decisión empieza aquí.</li>';$('save-status').textContent=`Guardado: ${current.persistence} · ${current.stats.explosions} explosiones`;
}
function sound(){if(!$('sound-toggle').checked)return;try{audio??=new AudioContext();audio.resume();const o=audio.createOscillator(),gain=audio.createGain();o.connect(gain);gain.connect(audio.destination);o.frequency.setValueAtTime(450,audio.currentTime);o.frequency.exponentialRampToValueAtTime(220,audio.currentTime+.14);gain.gain.setValueAtTime(.04,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.18);o.start();o.stop(audio.currentTime+.2);}catch{}}
function schedule(){clearTimeout(autoTimer);if(playPage&&!document.hidden&&!busy&&isAITurn()&&(current.game.mode==='human-ai'||autoplay))autoTimer=setTimeout(()=>move(true),current.game.mode==='ai-ai'?800:550);}
async function move(aiTurn,index){if(busy||!current?.game)return;busy=true;$('retry-ai').hidden=true;draw();try{const result=await api(aiTurn?'ai':'move',{revision:current.revision,index});sound();$('arena-title').textContent='Reacción en curso';$('turn-help').textContent='Cada envío añade una carga; las capturas cambian su color.';$('skip-animation').hidden=false;await animator.play(result);current=result;if(current.game.winner!==null)caption(`${winnerText()}. ${current.game.reason}. La cadena se detiene al terminar.`);}catch(e){autoplay=false;toast(e.message,true);try{const latest=await api('session');if(latest.game)current=latest;}catch{}$('retry-ai').hidden=!isAITurn();}finally{busy=false;$('skip-animation').hidden=true;draw();if($('retry-ai').hidden)schedule();}}
function newGame(){if(busy)return;$('restart-dialog').close();const [cols,rows]=$('size').value.split('x').map(Number);launchGame({rows,cols,mode:$('mode').value,difficulty:$('difficulty').value,rules:$('rules').value,useTranspositions:$('memory-toggle').checked});}
function startupError(error){
 connectionState='error';connection();
 if(playPage){$('creation-panel').hidden=false;$('creation-title').textContent='No se pudo abrir la partida';$('creation-message').textContent=error.message;$('retry-start').hidden=false;$('retry-start').disabled=false;$('arena-title').textContent='Conexión pendiente';$('turn-help').textContent='Puedes reintentar desde esta pantalla.';}
 else{$('setup-error').hidden=false;$('setup-error').textContent=error.message;}
}
async function createInGameTab(options){
 if(busy)return;creationRequest=options;busy=true;current=null;clearTimeout(autoTimer);$('retry-start').textContent='Reintentar';
 $('creation-panel').hidden=false;$('board-wrap').hidden=true;$('creation-title').textContent='Preparando tu partida…';$('creation-message').textContent='Estamos creando el tablero y guardando la partida. Puede tardar unos segundos.';$('retry-start').hidden=true;$('arena-title').textContent='Preparando partida…';caption('Espera a que aparezca el tablero.');
 try{current=await api('new',options);clearPendingGame();creationRequest=null;$('creation-panel').hidden=true;$('board-wrap').hidden=false;caption('Partida lista. Toca una casilla vacía para empezar.');}
 catch(error){startupError(error);}
 finally{busy=false;draw();if(current?.game)schedule();}
}
$('retry-start').addEventListener('click',()=>{if(creationRequest)createInGameTab(creationRequest);else{$('retry-start').disabled=true;restore().catch(startupError).finally(()=>$('retry-start').disabled=false);}});
for(const link of [document.querySelector('.play-back'),$('cancel-start')])link.addEventListener('click',clearPendingGame);
$('new-game').addEventListener('click',()=>{if(current?.game?.moves&&current.game.winner===null)$('restart-dialog').showModal();else newGame();});$('confirm-new').addEventListener('click',newGame);
$('board').addEventListener('click',e=>{const b=e.target.closest('[data-index]');if(b&&!b.disabled)move(false,Number(b.dataset.index));});
$('board').addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return;const b=e.target.closest('[data-index]');if(!b)return;e.preventDefault();const i=Number(b.dataset.index),cols=current.game.cols;if(e.key==='ArrowLeft'&&i%cols===0||e.key==='ArrowRight'&&i%cols===cols-1)return;const step={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1}[e.key],n=i+step;$('board').querySelector(`[data-index="${n}"]:not(:disabled)`)?.focus();});
$('skip-animation').addEventListener('click',()=>animator.skip());for(const id of ['risk-toggle','path-toggle'])$(id).addEventListener('change',draw);
$('step').addEventListener('click',()=>move(true));$('autoplay').addEventListener('click',()=>{autoplay=!autoplay;draw();if(autoplay)schedule();else clearTimeout(autoTimer);});$('retry-ai').addEventListener('click',()=>move(true));
document.querySelectorAll('.nav').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.page,.nav').forEach(el=>el.classList.remove('active'));$(b.dataset.page).classList.add('active');b.classList.add('active');if(b.dataset.page==='lab'&&current?.game)pollLab();}));
for(const [id,dialog]of Object.entries({'rules-open':'rules-dialog','rules-open-2':'rules-dialog','play-rules':'rules-dialog','agents-open':'agents-dialog','agents-open-2':'agents-dialog','menu-open':'menu-dialog','insights-open':'insights-dialog'}))$(id).addEventListener('click',()=>$(dialog).showModal());document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
function setupHint(){const [c,r]=$('size').value.split('x').map(Number);$('size-hint').textContent=`${c*r} casillas. ${c<=6&&r<=8?'Formato cómodo para móvil.':'En pantallas pequeñas puedes deslizar para explorar.'} Cada casilla conserva al menos 44 px para pulsar con precisión.`;$('rules-hint').textContent=$('rules').value==='classic'?'Sin trampas ni ventajas: aprende a unir, explotar y capturar.':'Trampas que absorben cargas y ventajas que añaden una. Se activan una sola vez.';$('difficulty').disabled=$('mode').value==='human-human';}for(const id of ['size','rules','mode','difficulty','memory-toggle'])$(id).addEventListener('change',()=>{settingsTouched=true;setupHint();});
function download(data,name){const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500);}$('export').addEventListener('click',()=>{if(current)download({...current,exportedAt:new Date().toISOString()},'tacticreaction-partida.json');});
function labButtons(disabled){$('run-benchmark').disabled=disabled;$('run-genetic').disabled=disabled;}
async function runLab(kind){try{labButtons(true);if(!current?.game){current=await api('new',{});draw();}await api('lab',{kind});$('lab-results').innerHTML='<div class="empty-large"><h2>El experimento está en marcha.</h2><p>Cada resultado se calcula con partidas reales.</p></div>';pollLab();}catch(e){labButtons(false);toast(e.message,true);}}
$('run-benchmark').addEventListener('click',()=>runLab('benchmark'));$('run-genetic').addEventListener('click',()=>runLab('genetic'));
async function pollLab(){clearTimeout(labTimer);try{const job=await api('lab');$('lab-progress').hidden=job.status!=='running';labButtons(job.status==='running');if(job.status==='running'){const p=job.progress??{current:0,total:1};$('lab-status').textContent=job.kind==='genetic'?'Evolucionando estrategias':'Evaluando al agente';$('lab-count').textContent=`${p.current} / ${p.total}`;$('progress').value=p.current/p.total*100;labTimer=setTimeout(pollLab,1500);}else if(job.status==='done'){labResult=job.result;drawLab();}else if(job.status==='error'){toast(job.error,true);$('lab-results').innerHTML=`<p>${esc(job.error)}</p>`;}}catch(e){labButtons(false);toast(e.message,true);}}
function drawLab(){const r=labResult;if(!r)return;const metric=(value,label)=>`<div><strong>${value}</strong><span>${label}</span></div>`;let content;
  if(r.kind==='benchmark'){content=`<div class="panel-heading"><h2>Evaluación completada</h2><span class="small-label">SEMILLA ${r.seed}</span></div><div class="result-metrics">${metric((r.winRate*100).toFixed(0)+'%','Victorias · '+r.wins+' de '+r.games)}${metric(r.meanMs.toFixed(1)+' ms','Tiempo medio por decisión')}${metric(number(r.nodes),'Nodos evaluados')}${metric(r.brier.toFixed(3),'Error de Brier · menor es mejor')}</div><p>${r.wins} victorias · ${r.losses} derrotas · ${r.draws} empates. Máximo observado: ${r.maxMs.toFixed(1)} ms.</p><table class="result-table"><thead><tr><th>Partida</th><th>Lado IA</th><th>Resultado</th><th>Jugadas</th><th>Brier</th></tr></thead><tbody>${r.matches.map((m,i)=>`<tr><td>${i+1}</td><td>${m.side}</td><td>${m.winner===0?(m.truncated?'Empate por límite':'Empate'):m.winner===m.side?'Victoria':'Derrota'}</td><td>${m.moves}</td><td>${m.brier?.toFixed(3)??'—'}</td></tr>`).join('')}</tbody></table><p class="lab-note">${esc(r.note)} La profundidad 1 no genera cortes alfa-beta internos; prueba el modo Táctico para observarlos.</p>`;}
  else {const wins=r.holdout.filter(m=>m.winner===m.side).length,points=r.history.map((h,i)=>`${40+i*150},${175-h.best*140}`).join(' ');content=`<div class="panel-heading"><h2>Evolución completada</h2><span class="small-label">SEMILLA ${r.seed}</span></div><div class="result-metrics">${metric(r.generations,'Generaciones')}${metric(r.trainingMatches,'Partidas de entrenamiento')}${metric((r.fitness*100).toFixed(0)+'%','Aptitud de la última generación')}${metric(wins+' / 4','Victorias en validación')}</div><svg class="result-chart" viewBox="0 0 530 220" role="img" aria-label="Mejor aptitud por generación"><path d="M30 25V180H510" fill="none" stroke="#3b4b60"/><polyline points="${points}" fill="none" stroke="#69edca" stroke-width="3"/>${r.history.map((h,i)=>`<circle cx="${40+i*150}" cy="${175-h.best*140}" r="5" fill="#69edca"/><text x="${40+i*150}" y="205" text-anchor="middle" fill="#a9bbd0" font-size="12">Gen. ${i+1}</text><text x="${40+i*150}" y="${160-h.best*140}" text-anchor="middle" fill="#d3efe6" font-size="12">${h.best.toFixed(2)}</text>`).join('')}</svg><table class="result-table"><thead><tr><th>Peso</th><th>Masa</th><th>Críticas</th><th>Posición</th><th>Ventaja</th><th>Riesgo</th></tr></thead><tbody><tr><td>Aprendido</td>${r.weights.map(w=>`<td>${w.toFixed(2)}</td>`).join('')}</tr></tbody></table><p class="lab-note">${esc(r.note)} La aptitud entre generaciones usa mapas distintos y puede disminuir.</p>`;}
  $('lab-results').innerHTML=content+`<div class="result-actions"><button class="secondary" id="download-lab">Descargar resultados · JSON</button>${r.kind==='genetic'?'<button class="primary" id="apply-weights">Aplicar pesos aprendidos</button>':''}</div>`;$('download-lab').addEventListener('click',()=>download(r,`tacticreaction-${r.kind}.json`));$('apply-weights')?.addEventListener('click',async()=>{try{current=await api('weights',{});draw();toast('Pesos aplicados. La IA los usará desde su próxima decisión.');}catch(e){toast(e.message,true);}});
}
async function restore(){
 const sequence=++restoreSequence,result=await api('session');
 if(sequence!==restoreSequence||busy||creationRequest)return;
 current=result;connection();$('creation-panel').hidden=true;$('board-wrap').hidden=false;draw();
 if(current.game){
  if(!settingsTouched){
  $('mode').value=current.game.mode;
  $('size').value=`${current.game.cols}x${current.game.rows}`;
  if(!$('size').value)$('size').value='6x8';
  $('difficulty').value=current.game.difficulty;
  $('rules').value=current.game.rules??'tactical';
  $('memory-toggle').checked=current.useTranspositions!==false;
  }
  $('creation-panel').hidden=true;$('board-wrap').hidden=false;
  draw();schedule();
 }else if(playPage){$('arena-title').textContent='Prepara tu primera partida';$('turn-help').textContent='Vuelve a la configuración con la flecha superior.';caption('Elige el tamaño y el modo antes de empezar.');}
 setupHint();
}
async function boot(){
 try{const speed=localStorage.getItem('reaction-speed');if(['slow','normal','fast','none'].includes(speed))$('animation-speed').value=speed;}catch{}
 document.body.classList.toggle('no-motion',$('animation-speed').value==='none');
 $('home-view').hidden=playPage;$('play-view').hidden=!playPage;document.body.classList.toggle('playing',playPage);
 try{
  if(playPage){const pending=pendingGame();if(pending){
   if(pending.requireConfirmation){creationRequest=pending;$('creation-panel').hidden=false;$('creation-title').textContent='Crear una nueva partida';$('creation-message').textContent='Confirma para empezar con esta configuración. Se reemplazará la partida guardada de este navegador.';$('retry-start').textContent='Crear partida';$('retry-start').hidden=false;return;}
   await createInGameTab(pending);return;
  }if(location.search.includes('preparing'))history.replaceState(null,'','/play');}
  await restore();
 }catch(error){startupError(error);}
}
new ResizeObserver(fitBoard).observe($('board-viewport'));
$('animation-speed').addEventListener('change',()=>{const speed=$('animation-speed').value;document.body.classList.toggle('no-motion',speed==='none');try{localStorage.setItem('reaction-speed',speed);}catch{}});
window.addEventListener('resize',fitBoard);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(autoTimer);if(busy)animator.skip();}else if(!busy&&!creationRequest)restore().catch(startupError);});
boot();
