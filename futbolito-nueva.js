/* Interfaz de cancha: todos los modos accionan el mismo marcador.
   No contiene credenciales ni otorga permisos. */
(()=>{
'use strict';
const el=id=>document.getElementById(id);
const root=document.querySelector('.app');
if(!root||!el('quickBoard'))return;
const slug=document.documentElement.dataset.club||'mala-clase';
const prefKey='futbolito-ui-v20261224:'+slug;
let prefs={mode:'dt',appearance:'auto',yellowSeconds:120};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(prefKey)||'{}'))}catch{}
const modes={dt:'Modo DT',quick:'Control rápido',teams:'Dos equipos',pitch:'Modo cancha',classic:'Vista detallada'};
const persist=()=>{try{localStorage.setItem(prefKey,JSON.stringify(prefs))}catch{}};
const hasActivity=()=>Boolean(state.running||state.elapsed||state.additionalAt||state.period!==1||state.scores.some(Boolean)||state.totalFouls.some(Boolean)||state.cards.length||state.redCards.length||state.penalties);
const text=(id,x)=>{const node=el(id);if(node&&node.textContent!==String(x))node.textContent=String(x)};
const show=(id,yes)=>{el(id).hidden=!yes};
const click=id=>el(id)?.click();
const auxElapsed=()=>{const a=state.auxClock;return a?Math.max(0,Math.floor((a.elapsedMs+(a.startedAt?Date.now()-a.startedAt:0))/1000)):0;};
const count=(arr,team)=>arr.filter(c=>c.team===team).length;
const origRender=render;
let mode='dt',pre=false,upcomingMatch=null;
const header=document.createElement('div');header.className='fv-toolbar';
header.innerHTML='<button type="button" id="fvHome" class="fv-icon" aria-label="Volver a Mi club">‹</button><label class="fv-mode-label"><span>Modo de control</span><select id="fvMode">'+Object.entries(modes).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label><button type="button" id="fvNew" class="fv-small">＋ Nuevo partido</button>';
root.querySelector('.view-switch').insertAdjacentElement('afterend',header);
const board=document.createElement('section');board.id='fvBoard';board.className='fv-board';
const fields=[['goal','⚽','Goles','homePlus','homeMinus','awayPlus','awayMinus'],['foul','⚑','Faltas','homeFoulPlus','homeFoulMinus','awayFoulPlus','awayFoulMinus'],['yellow','■','Amarillas','yellowBtn','','awayYellowBtn',''],['red','■','Rojas','redBtn','','awayRedBtn','']];
const side=(key,team)=>'<div class="fv-side '+team+'"><button type="button" class="fv-plus" data-action="'+key+'-'+team+'-plus" aria-label="Sumar '+key+' '+team+'">+</button><button type="button" class="fv-minus" data-action="'+key+'-'+team+'-minus" aria-label="Restar '+key+' '+team+'">−</button><strong id="fv-'+key+'-'+team+'">0</strong></div>';
board.innerHTML=`
<div class="fv-context" id="fvContext"></div>
<div class="fv-clock-panel"><div class="fv-clock-main"><span class="fv-period" id="fvPeriod">1.er tiempo</span><div id="fvClock" class="fv-clock">00:00</div></div><div class="fv-additional" id="fvAdditional" hidden><strong id="fvAdditionalTime">+00:00</strong><small>Adicional</small></div></div>
<div id="fvTimeNotice" class="fv-time-notice" role="status" hidden>Tiempo reglamentario cumplido</div>
<div class="fv-aux" id="fvAux" hidden><span>Cronómetro</span><strong id="fvAuxTime">00:00</strong><button type="button" id="fvAuxToggle" aria-label="Pausar cronómetro auxiliar">Ⅱ</button><button type="button" id="fvAuxReset" aria-label="Reiniciar cronómetro auxiliar">↻</button><button type="button" id="fvAuxClose" aria-label="Cerrar cronómetro auxiliar">×</button></div>
<div class="fv-scoreline"><div><div class="fv-crest" id="fvHomeCrest">MC</div><strong id="fvHomeName">Local</strong></div><div id="fvScore" class="fv-score">0 – 0</div><div><div class="fv-crest fv-away-crest" id="fvAwayCrest">R</div><strong id="fvAwayName">Rival</strong></div></div>
<div class="fv-time-actions"><button type="button" class="fv-play" id="fvPlay" aria-label="Iniciar o pausar">▶</button><button type="button" class="fv-period-btn" id="fvNext">Pasar al 2.º tiempo</button><button type="button" class="fv-aux-btn" id="fvAuxOpen" aria-label="Abrir cronómetro auxiliar"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="14" r="8"/><path d="M12 6V2M9 2h6M12 14l3-3M19 5l2 2"/></svg></button></div>
<section class="fv-matrix" aria-label="Goles, faltas, amarillas y rojas">
<div class="fv-matrix-head"><b id="fvLocalCol">Local</b><span>Evento</span><b id="fvAwayCol">Rival</b></div>
${fields.map(([k,s,l])=>'<div class="fv-stat fv-'+k+'">'+side(k,'home')+'<div class="fv-event"><span>'+s+'</span><b>'+l+'</b></div>'+side(k,'away')+'</div>').join('')}
</section>
<div class="fv-cumulative"><span>Faltas acumuladas</span><strong id="fvTotalFouls">0 – 0</strong></div>
<div id="fvSanctions" class="fv-sanctions" hidden></div>
<div class="fv-bottom"><span id="fvLast">Sin eventos registrados</span><button type="button" id="fvUndo">↶ Deshacer</button></div>
<div class="fv-secondary"><button type="button" id="fvHistory">Historial</button><button type="button" id="fvPens">Penales</button><button type="button" id="fvReset">Reiniciar</button></div>
`;
root.insertBefore(board,el('mainMatchArea'));
const dashboard=document.createElement('section');dashboard.id='fvDashboard';dashboard.className='fv-dashboard';dashboard.hidden=true;
dashboard.innerHTML=`
<div class="fv-dash-title"><a href="/Marcador-futbolito/inicio/">‹ Mis clubes</a><h1 id="fvClubName">Mi club</h1><label>Plantel activo<select id="fvSquad"></select></label></div>
<div class="fv-match-card"><small id="fvMatchStatus">PRÓXIMO PARTIDO</small><h2 id="fvMatchTitle">Prepara tu próximo encuentro</h2><p id="fvMatchInfo">Elige campeonato y rival en un paso.</p><button type="button" class="fv-primary" id="fvPrepare">＋ Nuevo partido</button><button type="button" class="fv-outline" id="fvContinue">Ir al marcador</button></div>
<h2>Mi club</h2><div class="fv-dash-grid">
<button type="button" data-route="roster"><span>♟</span><b>Planteles</b><small>Jugadores y dorsales</small></button>
<button type="button" data-route="competition"><span>🏆</span><b>Campeonatos</b><small>Rivales e historial</small></button>
<button type="button" data-route="people" hidden><span>♙</span><b>Personas y permisos</b><small>Roles e invitaciones</small></button>
<button type="button" data-route="identity" hidden><span>◈</span><b>Identidad del club</b><small>Escudo y colores</small></button>
<button type="button" data-route="settings"><span>⚙</span><b>Ajustes de partido</b><small>Reglas, tiempos y modo</small></button>
<button type="button" data-route="social"><span>▧</span><b>Diseños para redes</b><small>Prepartido y resultados</small></button>
</div>`;
root.insertBefore(dashboard,header);
const dialog=(id,title,html)=>{
 const d=document.createElement('dialog');d.id=id;d.className='fv-dialog';
 d.innerHTML='<div class="fv-dialog-head"><h2>'+title+'</h2><button type="button" data-dismiss aria-label="Cerrar">×</button></div>'+html;
 d.querySelector('[data-dismiss]').onclick=()=>d.close();document.body.append(d);return d;
};
const hist=dialog('fvHistoryDialog','Eventos del partido','<div id="fvEvents"></div>');
const roster=dialog('fvRosterDialog','Plantel','<label>Buscar jugador<input id="fvRosterSearch" type="search" placeholder="Nombre o dorsal"></label><div id="fvRosterList"></div><button type="button" class="fv-primary" id="fvRosterEdit" hidden>Administrar planteles</button>');
const pens=dialog('fvPensDialog','Definición a penales','<p>Registro independiente del marcador reglamentario. Se conserva en este dispositivo.</p><div id="fvPenaltyRows"></div><button type="button" class="fv-outline" id="fvPenClear">Borrar tanda</button>');
function safeModal(d){if(!d.open)d.showModal()}
function resetUndo(message,fn){setLastAction(message,fn);render()}
function removeCard(team,kind){
 const arr=kind==='yellow'?state.cards:state.redCards;
 const i=arr.findLastIndex(c=>c.team===team);
 if(i<0)return;
 const record=arr[i];
 if(record.autoDoubleYellow){alert('Corrige la segunda amarilla para quitar su expulsión automática.');return;}
 const before={cards:[...state.cards],redCards:[...state.redCards],periodFouls:[...state.periodFouls],totalFouls:[...state.totalFouls],firstHalfFouls:state.firstHalfFouls&&[...state.firstHalfFouls]};
 if(record.foulCounted){
  const n=team==='home'?0:1;
  state.totalFouls[n]=Math.max(0,state.totalFouls[n]-1);
  const reset=window.FutbolitoHub?.prefs().resetFouls!==false;
  if(record.period===state.period||!reset)state.periodFouls[n]=Math.max(0,state.periodFouls[n]-1);
  if(record.period===1&&state.period===2&&state.firstHalfFouls)state.firstHalfFouls[n]=Math.max(0,state.firstHalfFouls[n]-1);
 }
 arr.splice(i,1);
 // El render existente concilia expulsiones automáticas.
 resetUndo('Tarjeta corregida · '+record.player,()=>{Object.assign(state,before);render()});
}
function correction(id,kind,team){
 const snap={scores:[...state.scores],goals:[...state.goals],periodFouls:[...state.periodFouls],totalFouls:[...state.totalFouls]};
 click(id);
 const n=team==='home'?0:1;
 if(kind==='goal'?snap.scores[n]===state.scores[n]:snap.periodFouls[n]===state.periodFouls[n])return;
 resetUndo(kind==='goal'?'Gol corregido':'Falta corregida',()=>{Object.assign(state,snap);render()});
}
board.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{
 if(state.period>2)return;
 const [key,team,action]=b.dataset.action.split('-');
 const f=fields.find(r=>r[0]===key);
 if(action==='minus'&&(key==='yellow'||key==='red')){removeCard(team,key);return;}
 const id=f[team==='home'?(action==='plus'?3:4):(action==='plus'?5:6)];
 if(action==='minus')correction(id,key,team);else click(id);
});
el('fvPlay').onclick=()=>click('toggleBtn');
el('fvNext').onclick=()=>{if(state.period===2&& !confirm('¿Finalizar el partido y guardar su resultado?'))return;click('periodBtn')};
el('fvUndo').onclick=()=>click('undoAction');
el('fvReset').onclick=()=>click('resetBtn');
el('fvAuxOpen').onclick=()=>{if(!state.auxClock)state.auxClock={elapsedMs:0,startedAt:Date.now()};else if(!state.auxClock.startedAt)state.auxClock.startedAt=Date.now();render()};
el('fvAuxToggle').onclick=()=>{const a=state.auxClock;if(!a)return;if(a.startedAt){a.elapsedMs+=Date.now()-a.startedAt;a.startedAt=0}else a.startedAt=Date.now();render()};
el('fvAuxReset').onclick=()=>{if(state.auxClock){state.auxClock.elapsedMs=0;if(state.auxClock.startedAt)state.auxClock.startedAt=Date.now();render()}};
el('fvAuxClose').onclick=()=>{state.auxClock=null;render()};
el('fvHistory').onclick=()=>{drawHistory();safeModal(hist)};
function drawHistory(){
 const list=el('fvEvents');list.replaceChildren();
 const entries=[...state.goals.map(g=>({...g,label:'⚽ Gol',name:g.scorer})),...state.cards.map(g=>({...g,label:'🟨 Amarilla',name:g.player})),...state.redCards.map(g=>({...g,label:'🟥 Roja',name:g.player}))].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
 for(const g of entries){const p=document.createElement('p');p.className='fv-listrow';p.textContent=g.label+' · '+(g.team==='home'?teamName():state.awayName)+(g.name?' · '+g.name:'')+' · '+(g.period||1)+'T '+fmt(g.elapsedAt??g.matchElapsed??0)+(g.extraAt?' +'+fmt(g.extraAt):'');list.append(p)}
 if(!entries.length)list.textContent='Aún no hay eventos.';
}
function drawRoster(){
 const list=el('fvRosterList'),q=el('fvRosterSearch').value.trim().toLowerCase();list.replaceChildren();
 for(const [n,name] of state.teams[teamName()]||[]){if(q&&!String(n+' '+name).toLowerCase().includes(q))continue;const row=document.createElement('div');row.className='fv-listrow';const nEl=document.createElement('b');nEl.textContent=n;const nameEl=document.createElement('span');nameEl.textContent=name;row.append(nEl,nameEl);list.append(row)}
 if(!list.children.length)list.textContent='No hay jugadores que coincidan.';
}
el('fvRosterSearch').oninput=drawRoster;
el('fvRosterEdit').onclick=()=>location.assign('/Marcador-futbolito/acceso/?club='+encodeURIComponent(slug));
function drawPens(){
 const p=state.penalties||[[],[]];const r=el('fvPenaltyRows');r.replaceChildren();
 p.forEach((attempts,i)=>{const row=document.createElement('div');row.className='fv-pen-row';const h=document.createElement('strong');h.textContent=(i?state.awayName:teamName())+' · '+attempts.filter(Boolean).length;const marks=document.createElement('div');marks.textContent=attempts.map(x=>x?'●':'×').join(' ')||'Sin remates';row.append(h,marks);for(const [label,value] of [['✓ Gol',true],['× Falló',false],['↶ Quitar',null]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.disabled=state.period===3;b.onclick=()=>{state.penalties??=[[],[]];if(value===null)state.penalties[i].pop();else state.penalties[i].push(value);save();drawPens()};row.append(b)}r.append(row)});
}
el('fvPens').onclick=()=>{drawPens();safeModal(pens)};
el('fvPenClear').onclick=()=>{if(state.period!==3&&confirm('¿Borrar los penales registrados?')){state.penalties=null;save();drawPens()}};
function selectMode(next){
 mode=modes[next]?next:'dt';prefs.mode=mode;persist();el('fvMode').value=mode;
 board.dataset.mode=mode;board.dataset.theme=prefs.appearance==='auto'?(mode==='teams'?'light':'dark'):prefs.appearance;
 document.body.classList.toggle('fv-classic',mode==='classic');
 document.body.classList.remove('quick-mode');
 show('fvBoard',!pre&&mode!=='classic');show('mainMatchArea',!pre&&mode==='classic');show('quickBoard',false);
 if(window.updateFloating)window.updateFloating();
 renderBoard();
}
el('fvMode').onchange=()=>selectMode(el('fvMode').value);
function refreshSquad(){
 const s=el('fvSquad'),names=Object.keys(state.teams);if(JSON.stringify([...s.options].map(o=>o.value))!==JSON.stringify(names)){s.replaceChildren(...names.map(n=>new Option(n,n)))}
 s.value=teamName();
}
el('fvSquad').onchange=()=>{const next=el('fvSquad').value;if(window.FutbolitoCambiarPlantel)window.FutbolitoCambiarPlantel.seleccionar(next);else{el('homeTeam').value=next;el('homeTeam').dispatchEvent(new Event('change'))}refreshSquad();renderBoard()};
function renderBoard(){
 const home=teamName(),away=el('awayName').value.trim()||'Rival';
 text('fvContext',state.matchContext?.round||'');show('fvContext',Boolean(state.matchContext?.round));
 text('fvClock',fmt(state.elapsed));text('fvPeriod',(state.period===1?'1.er tiempo':state.period===2?'2.º tiempo':'Finalizado')+(state.additionalAt&&state.period<=2&&window.FutbolitoHub?.prefs().timeAlert!==false?' · cumplido':''));
 show('fvAdditional',Boolean(state.additionalAt&&state.period<=2&&window.FutbolitoHub?.prefs().showAdditional!==false));show('fvTimeNotice',Boolean(state.additionalAt&&state.period<=2&&window.FutbolitoHub?.prefs().timeAlert!==false&&window.FutbolitoHub?.prefs().showAdditional===false));text('fvAdditionalTime','+'+fmt(additionalSeconds()));
 show('fvAux',Boolean(state.auxClock));text('fvAuxTime',fmt(auxElapsed()));text('fvAuxToggle',state.auxClock?.startedAt?'Ⅱ':'▶');
 text('fvHomeName',home);text('fvAwayName',away);text('fvLocalCol',home);text('fvAwayCol',away);
 const logo=localStorage.getItem('futbolito-default-home-logo:'+slug);const crest=el('fvHomeCrest');
 if(logo&&logo.startsWith('data:image/')){if(crest.firstElementChild?.src!==logo){const im=document.createElement('img');im.src=logo;im.alt='Escudo local';crest.replaceChildren(im)}}else text('fvHomeCrest',home.split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase());
 text('fvAwayCrest',away.split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase());
 text('fvScore',state.scores.join(' – '));text('fvTotalFouls',state.totalFouls.join(' – '));text('fvPlay',state.running?'Ⅱ':'▶');el('fvPlay').disabled=el('toggleBtn').disabled;
 text('fvNext',state.period===1?'Pasar al 2.º tiempo':state.period===2?'Finalizar partido':'Partido finalizado');el('fvNext').disabled=state.period>2;
 const counts={goal:state.scores,foul:state.periodFouls,yellow:[count(state.cards,'home'),count(state.cards,'away')],red:[count(state.redCards,'home'),count(state.redCards,'away')]};
 for(const [k,values] of Object.entries(counts))['home','away'].forEach((team,n)=>{text('fv-'+k+'-'+team,values[n]);board.querySelector('[data-action="'+k+'-'+team+'-minus"]').disabled=!values[n]||state.period>2;board.querySelector('[data-action="'+k+'-'+team+'-plus"]').disabled=state.period>2});
 const active=window.FutbolitoHub?.prefs().showYellowPopup!==false&&state.period<=2?state.cards.filter(c=>sanctionRemaining(c)>0):[];
 const san=el('fvSanctions');const sig=active.map(c=>(c.player||'Jugador')+' · '+(c.team==='home'?'Local':'Visita')+' · '+fmt(sanctionRemaining(c))).join('|');
 if(san.dataset.sig!==sig){san.dataset.sig=sig;san.replaceChildren(...active.map(c=>{const b=document.createElement('div');b.textContent='🟨 '+(c.player||'Jugador')+' · '+(c.team==='home'?'Local':'Visita')+' · '+fmt(sanctionRemaining(c));return b}))}
 san.hidden=!active.length;
 el('fvUndo').disabled=!actionUndo||state.period>2;text('fvLast',el('lastAction').classList.contains('hidden')?'Sin corrección pendiente':el('lastActionText').textContent);
 if(pre){refreshSquad();text('fvMatchStatus',state.archivePending?'HISTORIAL PENDIENTE':state.period===3?'ÚLTIMO PARTIDO':hasActivity()?'PARTIDO EN CURSO':state.matchPrepared?'PARTIDO PREPARADO':'PRÓXIMO PARTIDO');text('fvMatchTitle',state.matchPrepared||hasActivity()?home+' vs '+away:upcomingMatch?home+' vs '+upcomingMatch.rival:'Prepara tu próximo encuentro');text('fvMatchInfo',state.matchContext?.round|| (hasActivity()?state.scores.join(' – ')+' · '+fmt(state.elapsed):upcomingMatch?upcomingMatch.round+' · '+upcomingMatch.when:'Elige campeonato y rival en un paso.'));text('fvContinue',hasActivity()&&state.period!==3?'Continuar partido':'Ir al marcador')}
}
render=function(...a){const v=origRender.apply(this,a);renderBoard();return v};
const prevLast=setLastAction;
setLastAction=function(...a){prevLast.apply(this,a);renderBoard()};
el('undoAction').addEventListener('click',renderBoard);
const setPre=on=>{pre=on;document.body.classList.toggle('fv-pre',on);show('fvDashboard',on);header.hidden=on;selectMode(mode);window.scrollTo(0,0)};
el('fvHome').onclick=()=>setPre(true);
el('fvContinue').onclick=()=>setPre(false);
function openNew(){if(window.FutbolitoTorneos?.newMatch)window.FutbolitoTorneos.newMatch();else alert('Todavía se está cargando la gestión de campeonatos. Intenta nuevamente.')};
el('fvNew').onclick=openNew;el('fvPrepare').onclick=openNew;
function settings(tab){const b=el('fHubSettingsButton');if(!b){alert('Los ajustes se están cargando.');return}b.click();click(tab)}
dashboard.querySelectorAll('[data-route]').forEach(b=>b.onclick=()=>{
 switch(b.dataset.route){case'roster':drawRoster();safeModal(roster);break;case'competition':settings('hubTabComp');break;case'people':location.assign('/Marcador-futbolito/usuarios/?club='+encodeURIComponent(slug));break;case'identity':settings('hubTabLook');break;case'settings':settings('hubTabGame');break;case'social':if(el('fHubSocial'))safeModal(el('fHubSocial'));break}
});
window.FutbolitoUI={upcoming(next){upcomingMatch=next;renderBoard()},mode:()=>mode,selectMode,showDashboard:setPre,hasActivity,prefs:()=>({...prefs}),applySettings(opts){Object.assign(prefs,opts);persist();if(!hasActivity())state.yellowSeconds=prefs.yellowSeconds;selectMode(prefs.mode);render()},prepared(){setPre(false);render()},updateRole(isManager){for(const b of dashboard.querySelectorAll('[data-route="people"],[data-route="identity"]'))b.hidden=!isManager;el('fvRosterEdit').hidden=!isManager},refresh:renderBoard};
const savedMode=new URLSearchParams(location.search).get('vista');selectMode(savedMode==='rapida'?'quick':savedMode==='completa'?'classic':prefs.mode);
if(!state.yellowSeconds)state.yellowSeconds=prefs.yellowSeconds;
const observer=new MutationObserver(()=>{if(document.documentElement.classList.contains('futbolito-unlocked')){text('fvClubName',el('authorizedClub')?.textContent||slug);renderBoard();if(new URLSearchParams(location.search).get('previo')==='1'&&!window.__fvPreOpened){window.__fvPreOpened=true;setPre(true)}}});
observer.observe(document.documentElement,{attributes:true,attributeFilter:['class']});
if(document.documentElement.classList.contains('futbolito-unlocked')&&new URLSearchParams(location.search).get('previo')==='1')setPre(true);
setInterval(()=>{if(state.additionalAt||state.auxClock){renderBoard();if(state.additionalAt&&mode==='classic')renderSanctionBubbles()}},500);
window.addEventListener('futbolito:squad-changed',()=>renderBoard());
renderBoard();
})();
